use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::{AppError, AppResult};

pub const MAX_SIDE: i32 = 16_384;

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Document {
    pub id: Uuid,
    pub project_id: Uuid,
    pub name: String,
    pub width: i32,
    pub height: i32,
    pub content_size: i64,
    pub has_content: bool,
    pub has_thumbnail: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

/// Storage keys of a document (never serialized).
#[derive(Debug, FromRow)]
pub struct Keys {
    pub content_key: Option<String>,
    pub thumbnail_key: Option<String>,
}

const COLUMNS: &str = "id, project_id, name, width, height, content_size,
    content_key IS NOT NULL AS has_content, thumbnail_key IS NOT NULL AS has_thumbnail,
    created_at, updated_at";

/// Documents of a project; the caller checks read access to the project
/// (owner, or teacher reviewing a submission).
pub async fn list(db: &PgPool, project_id: Uuid) -> AppResult<Vec<Document>> {
    Ok(sqlx::query_as(&format!(
        "SELECT {COLUMNS} FROM documents WHERE project_id = $1 ORDER BY updated_at DESC"
    ))
    .bind(project_id)
    .fetch_all(db)
    .await?)
}

pub async fn find(db: &PgPool, owner: Uuid, id: Uuid) -> AppResult<Document> {
    sqlx::query_as(&format!(
        "SELECT {COLUMNS} FROM documents WHERE id = $1 AND owner_id = $2"
    ))
    .bind(id)
    .bind(owner)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}

pub async fn keys(db: &PgPool, owner: Uuid, id: Uuid) -> AppResult<Keys> {
    sqlx::query_as(
        "SELECT content_key, thumbnail_key FROM documents WHERE id = $1 AND owner_id = $2",
    )
    .bind(id)
    .bind(owner)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}

/// Storage keys for read access: the owner, or a teacher who can read the
/// project through a submission.
pub async fn keys_readable(db: &PgPool, user: Uuid, id: Uuid) -> AppResult<Keys> {
    sqlx::query_as(&format!(
        "SELECT d.content_key, d.thumbnail_key FROM documents d
         JOIN projects p ON p.id = d.project_id
         WHERE d.id = $1 AND {}",
        crate::modules::projects::can_read(2)
    ))
    .bind(id)
    .bind(user)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}

pub async fn create(
    db: &PgPool,
    owner: Uuid,
    project_id: Uuid,
    name: &str,
    width: i32,
    height: i32,
) -> AppResult<Document> {
    let id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO documents (id, project_id, owner_id, name, width, height)
         VALUES ($1, $2, $3, $4, $5, $6)",
    )
    .bind(id)
    .bind(project_id)
    .bind(owner)
    .bind(name)
    .bind(width)
    .bind(height)
    .execute(db)
    .await?;
    find(db, owner, id).await
}

pub async fn update_meta(
    db: &PgPool,
    owner: Uuid,
    id: Uuid,
    name: Option<&str>,
    width: Option<i32>,
    height: Option<i32>,
) -> AppResult<Document> {
    let result = sqlx::query(
        "UPDATE documents SET name = COALESCE($3, name), width = COALESCE($4, width),
            height = COALESCE($5, height), updated_at = now()
         WHERE id = $1 AND owner_id = $2",
    )
    .bind(id)
    .bind(owner)
    .bind(name)
    .bind(width)
    .bind(height)
    .execute(db)
    .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    find(db, owner, id).await
}

/// Which storage object of a document to replace.
#[derive(Clone, Copy)]
pub enum Slot {
    Content { size: i64 },
    Thumbnail,
}

/// Points the document at a newly written blob; returns the previous key
/// (to delete from storage once the row is committed).
pub async fn replace_blob(
    db: &PgPool,
    owner: Uuid,
    id: Uuid,
    slot: Slot,
    key: &str,
) -> AppResult<Option<String>> {
    let mut tx = db.begin().await?;
    let current: Keys = sqlx::query_as(
        "SELECT content_key, thumbnail_key FROM documents WHERE id = $1 AND owner_id = $2 FOR UPDATE",
    )
    .bind(id)
    .bind(owner)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or(AppError::NotFound)?;
    let old = match slot {
        Slot::Content { size } => {
            sqlx::query(
                "UPDATE documents SET content_key = $2, content_size = $3, updated_at = now() WHERE id = $1",
            )
            .bind(id)
            .bind(key)
            .bind(size)
            .execute(&mut *tx)
            .await?;
            current.content_key
        }
        Slot::Thumbnail => {
            sqlx::query("UPDATE documents SET thumbnail_key = $2 WHERE id = $1")
                .bind(id)
                .bind(key)
                .execute(&mut *tx)
                .await?;
            current.thumbnail_key
        }
    };
    sqlx::query("UPDATE projects SET updated_at = now() WHERE id = (SELECT project_id FROM documents WHERE id = $1)")
        .bind(id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(old)
}

/// Deletes the row and returns its storage keys.
pub async fn delete(db: &PgPool, owner: Uuid, id: Uuid) -> AppResult<Vec<String>> {
    let keys: Keys = sqlx::query_as(
        "DELETE FROM documents WHERE id = $1 AND owner_id = $2 RETURNING content_key, thumbnail_key",
    )
    .bind(id)
    .bind(owner)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)?;
    Ok(keys
        .content_key
        .into_iter()
        .chain(keys.thumbnail_key)
        .collect())
}
