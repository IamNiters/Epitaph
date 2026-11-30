use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use super::projects::can_read;
use crate::error::{AppError, AppResult};

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Media {
    pub id: Uuid,
    pub project_id: Uuid,
    pub kind: String,
    pub source: String,
    pub generation_job_id: Option<Uuid>,
    pub original_filename: String,
    pub content_type: String,
    pub size_bytes: i64,
    pub created_at: DateTime<Utc>,
    #[serde(skip)]
    pub storage_key: String,
}

const COLUMNS: &str =
    "m.id, m.project_id, m.kind, m.source, m.generation_job_id, m.original_filename,
    m.content_type, m.size_bytes, m.created_at, m.storage_key";

/// Accepted types, mapped to the media kind stored in the database.
pub fn kind_for_content_type(content_type: &str) -> Option<&'static str> {
    match content_type {
        "image/png" | "image/jpeg" | "image/webp" | "image/gif" | "image/avif" => Some("image"),
        "video/mp4" | "video/webm" | "video/quicktime" => Some("video"),
        _ => None,
    }
}

pub fn extension_for(content_type: &str) -> &'static str {
    match content_type {
        "image/png" => "png",
        "image/jpeg" => "jpg",
        "image/webp" => "webp",
        "image/gif" => "gif",
        "image/avif" => "avif",
        "video/mp4" => "mp4",
        "video/webm" => "webm",
        "video/quicktime" => "mov",
        _ => "bin",
    }
}

pub struct NewMedia<'a> {
    pub id: Uuid,
    pub project_id: Uuid,
    pub owner_id: Uuid,
    pub kind: &'a str,
    pub source: &'a str,
    pub generation_job_id: Option<Uuid>,
    pub original_filename: &'a str,
    pub content_type: &'a str,
    pub size_bytes: i64,
    pub storage_key: &'a str,
}

pub async fn insert(db: &PgPool, m: NewMedia<'_>) -> AppResult<Media> {
    sqlx::query(
        "INSERT INTO media (id, project_id, owner_id, kind, source, generation_job_id,
            original_filename, content_type, size_bytes, storage_key)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
    )
    .bind(m.id)
    .bind(m.project_id)
    .bind(m.owner_id)
    .bind(m.kind)
    .bind(m.source)
    .bind(m.generation_job_id)
    .bind(m.original_filename)
    .bind(m.content_type)
    .bind(m.size_bytes)
    .bind(m.storage_key)
    .execute(db)
    .await?;
    find_readable(db, m.owner_id, m.id).await
}

/// Media of a project the caller can read (owner or reviewing teacher).
pub async fn list_for_project(db: &PgPool, user: Uuid, project_id: Uuid) -> AppResult<Vec<Media>> {
    Ok(sqlx::query_as(&format!(
        "SELECT {COLUMNS} FROM media m JOIN projects p ON p.id = m.project_id
         WHERE m.project_id = $1 AND {} ORDER BY m.created_at DESC",
        can_read(2)
    ))
    .bind(project_id)
    .bind(user)
    .fetch_all(db)
    .await?)
}

pub async fn list_for_job(db: &PgPool, job_id: Uuid) -> AppResult<Vec<Media>> {
    Ok(sqlx::query_as(&format!(
        "SELECT {COLUMNS} FROM media m WHERE m.generation_job_id = $1 ORDER BY m.created_at"
    ))
    .bind(job_id)
    .fetch_all(db)
    .await?)
}

pub async fn find_readable(db: &PgPool, user: Uuid, id: Uuid) -> AppResult<Media> {
    sqlx::query_as(&format!(
        "SELECT {COLUMNS} FROM media m JOIN projects p ON p.id = m.project_id
         WHERE m.id = $1 AND {}",
        can_read(2)
    ))
    .bind(id)
    .bind(user)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}

/// Only the owner can delete.
pub async fn delete(db: &PgPool, owner: Uuid, id: Uuid) -> AppResult<String> {
    sqlx::query_scalar("DELETE FROM media WHERE id = $1 AND owner_id = $2 RETURNING storage_key")
        .bind(id)
        .bind(owner)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::NotFound)
}
