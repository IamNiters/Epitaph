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
    pub is_public: bool,
    pub created_at: DateTime<Utc>,
    #[serde(skip)]
    pub storage_key: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ClassmateGallery {
    pub user_id: Uuid,
    /// The caller sees every item of this member (teacher or administrator).
    pub supervised: bool,
    pub display_name: String,
    pub role: String,
    pub gallery_public: bool,
    pub media: Vec<Media>,
}

const COLUMNS: &str =
    "m.id, m.project_id, m.kind, m.source, m.generation_job_id, m.original_filename,
    m.content_type, m.size_bytes, m.is_public, m.created_at, m.storage_key";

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

/// All media owned by the caller across all their projects.
pub async fn list_for_owner(db: &PgPool, owner: Uuid) -> AppResult<Vec<Media>> {
    Ok(sqlx::query_as(&format!(
        "SELECT {COLUMNS} FROM media m WHERE m.owner_id = $1 ORDER BY m.created_at DESC LIMIT 200"
    ))
    .bind(owner)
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

/// Any media by id, without access check: only for routes that verified a
/// signed link (`modules::media_links`).
pub async fn find_by_id(db: &PgPool, id: Uuid) -> AppResult<Media> {
    sqlx::query_as(&format!("SELECT {COLUMNS} FROM media m WHERE m.id = $1"))
        .bind(id)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::NotFound)
}

/// Readable by: owner, reviewing teacher of a submitted project, a classmate
/// when both the owner's gallery and the media item are public, or any class
/// member viewing an entry in a class Battle Prompt. Supervisors (site
/// administrators, the owner's teachers) read everything via `can_read`.
/// A classmate invited on a workflow reads the owner's media that workflow
/// uses, whatever their visibility.
pub async fn find_readable(db: &PgPool, user: Uuid, id: Uuid) -> AppResult<Media> {
    sqlx::query_as(&format!(
        "SELECT {COLUMNS} FROM media m
         JOIN projects p ON p.id = m.project_id
         JOIN users u ON u.id = m.owner_id
         WHERE m.id = $1 AND (
             {}
             OR (
                 m.is_public = true AND u.gallery_public = true
                 AND EXISTS (
                     SELECT 1 FROM class_members cm1
                     JOIN class_members cm2 ON cm1.class_id = cm2.class_id
                     WHERE cm1.user_id = m.owner_id AND cm2.user_id = $2
                 )
             )
             OR EXISTS (
                 SELECT 1 FROM battle_entries be
                 JOIN battle_sessions bs ON bs.id = be.battle_id
                 JOIN class_members cm ON cm.class_id = bs.class_id
                 WHERE be.media_id = m.id AND cm.user_id = $2
             )
             OR EXISTS (
                 SELECT 1 FROM workflow_collaborators wc
                 JOIN workflows w ON w.id = wc.workflow_id
                 JOIN projects wp ON wp.id = w.project_id
                 WHERE wc.user_id = $2 AND wp.owner_id = m.owner_id
                   AND strpos(w.graph::text, m.id::text) > 0
             )
         )",
        can_read(2)
    ))
    .bind(id)
    .bind(user)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}

/// Only the owner can change visibility of a media item.
pub async fn set_visibility(
    db: &PgPool,
    owner: Uuid,
    id: Uuid,
    is_public: bool,
) -> AppResult<Media> {
    sqlx::query_as(&format!(
        "UPDATE media m SET is_public = $3
         WHERE m.id = $1 AND m.owner_id = $2
         RETURNING {COLUMNS}"
    ))
    .bind(id)
    .bind(owner)
    .bind(is_public)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}

/// Lists all members of a class together with their public media items (empty
/// when a member has set their gallery to private). With `everything`
/// (teachers of the class, site administrators) every item of every member
/// is listed, private ones included.
pub async fn list_class_galleries(
    db: &PgPool,
    class_id: Uuid,
    everything: bool,
) -> AppResult<Vec<ClassmateGallery>> {
    #[derive(FromRow)]
    struct MemberRow {
        user_id: Uuid,
        display_name: String,
        role: String,
        gallery_public: bool,
    }

    let members: Vec<MemberRow> = sqlx::query_as(
        "SELECT u.id AS user_id, u.display_name, cm.role, u.gallery_public
         FROM class_members cm
         JOIN users u ON u.id = cm.user_id
         WHERE cm.class_id = $1
         ORDER BY cm.role DESC, u.display_name ASC",
    )
    .bind(class_id)
    .fetch_all(db)
    .await?;

    let mut out = Vec::with_capacity(members.len());
    for m in members {
        let items = if m.gallery_public || everything {
            sqlx::query_as(&format!(
                "SELECT {COLUMNS} FROM media m
                 WHERE m.owner_id = $1 AND ($2 OR m.is_public = true)
                 ORDER BY m.created_at DESC LIMIT $3"
            ))
            .bind(m.user_id)
            .bind(everything)
            .bind(if everything { 200_i64 } else { 36 })
            .fetch_all(db)
            .await?
        } else {
            Vec::new()
        };
        out.push(ClassmateGallery {
            user_id: m.user_id,
            display_name: m.display_name,
            role: m.role,
            gallery_public: m.gallery_public,
            supervised: everything,
            media: items,
        });
    }
    Ok(out)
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
