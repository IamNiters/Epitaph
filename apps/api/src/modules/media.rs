use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::{AppError, AppResult};

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Media {
    pub id: Uuid,
    pub project_id: Uuid,
    pub kind: String,
    pub original_filename: String,
    pub content_type: String,
    pub size_bytes: i64,
    pub created_at: DateTime<Utc>,
    #[serde(skip)]
    pub storage_key: String,
}

const COLUMNS: &str =
    "id, project_id, kind, original_filename, content_type, size_bytes, created_at, storage_key";

/// Accepted upload types, mapped to the media kind stored in the database.
pub fn kind_for_content_type(content_type: &str) -> Option<&'static str> {
    match content_type {
        "image/png" | "image/jpeg" | "image/webp" | "image/gif" | "image/avif" => Some("image"),
        "video/mp4" | "video/webm" | "video/quicktime" => Some("video"),
        _ => None,
    }
}

pub struct NewMedia<'a> {
    pub id: Uuid,
    pub project_id: Uuid,
    pub owner_id: Uuid,
    pub kind: &'a str,
    pub original_filename: &'a str,
    pub content_type: &'a str,
    pub size_bytes: i64,
    pub storage_key: &'a str,
}

pub async fn insert(db: &PgPool, m: NewMedia<'_>) -> AppResult<Media> {
    Ok(sqlx::query_as(&format!(
        "INSERT INTO media (id, project_id, owner_id, kind, original_filename, content_type, size_bytes, storage_key)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING {COLUMNS}"
    ))
    .bind(m.id)
    .bind(m.project_id)
    .bind(m.owner_id)
    .bind(m.kind)
    .bind(m.original_filename)
    .bind(m.content_type)
    .bind(m.size_bytes)
    .bind(m.storage_key)
    .fetch_one(db)
    .await?)
}

pub async fn list_for_project(db: &PgPool, owner: Uuid, project_id: Uuid) -> AppResult<Vec<Media>> {
    Ok(sqlx::query_as(&format!(
        "SELECT {COLUMNS} FROM media WHERE project_id = $1 AND owner_id = $2 ORDER BY created_at DESC"
    ))
    .bind(project_id)
    .bind(owner)
    .fetch_all(db)
    .await?)
}

pub async fn find(db: &PgPool, owner: Uuid, id: Uuid) -> AppResult<Media> {
    sqlx::query_as(&format!(
        "SELECT {COLUMNS} FROM media WHERE id = $1 AND owner_id = $2"
    ))
    .bind(id)
    .bind(owner)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}

pub async fn delete(db: &PgPool, owner: Uuid, id: Uuid) -> AppResult<Media> {
    sqlx::query_as(&format!(
        "DELETE FROM media WHERE id = $1 AND owner_id = $2 RETURNING {COLUMNS}"
    ))
    .bind(id)
    .bind(owner)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}
