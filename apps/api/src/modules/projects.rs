use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::{AppError, AppResult};

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: Uuid,
    pub owner_id: Uuid,
    pub name: String,
    pub description: String,
    pub media_count: i64,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

const SELECT: &str = "SELECT p.id, p.owner_id, p.name, p.description,
        (SELECT COUNT(*) FROM media m WHERE m.project_id = p.id) AS media_count,
        p.created_at, p.updated_at
    FROM projects p";

/// SQL predicate: user `$n` may read project `p` — they own it, or they
/// teach a class where it was submitted for an assignment, or they
/// supervise its owner (see `supervision`).
pub fn can_read(param: u8) -> String {
    format!(
        "(p.owner_id = ${param} OR EXISTS (
            SELECT 1 FROM submissions s
            JOIN assignments a ON a.id = s.assignment_id
            JOIN class_members cm ON cm.class_id = a.class_id
            WHERE s.project_id = p.id AND cm.user_id = ${param} AND cm.role = 'teacher')
         OR {})",
        super::supervision::supervises_sql(param, "p.owner_id")
    )
}

pub async fn list(db: &PgPool, owner: Uuid) -> AppResult<Vec<Project>> {
    Ok(sqlx::query_as(&format!(
        "{SELECT} WHERE p.owner_id = $1 ORDER BY p.updated_at DESC"
    ))
    .bind(owner)
    .fetch_all(db)
    .await?)
}

/// Read access (owner or reviewing teacher).
pub async fn find_readable(db: &PgPool, user: Uuid, id: Uuid) -> AppResult<Project> {
    sqlx::query_as(&format!("{SELECT} WHERE p.id = $1 AND {}", can_read(2)))
        .bind(id)
        .bind(user)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::NotFound)
}

pub async fn ensure_readable(db: &PgPool, user: Uuid, id: Uuid) -> AppResult<()> {
    let ok: bool = sqlx::query_scalar(&format!(
        "SELECT EXISTS(SELECT 1 FROM projects p WHERE p.id = $1 AND {})",
        can_read(2)
    ))
    .bind(id)
    .bind(user)
    .fetch_one(db)
    .await?;
    ok.then_some(()).ok_or(AppError::NotFound)
}

/// Ensures the project exists and belongs to `owner` (404 otherwise, so
/// other users' project ids are not disclosed).
pub async fn ensure_owned(db: &PgPool, owner: Uuid, id: Uuid) -> AppResult<()> {
    let ok: bool =
        sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM projects WHERE id = $1 AND owner_id = $2)")
            .bind(id)
            .bind(owner)
            .fetch_one(db)
            .await?;
    ok.then_some(()).ok_or(AppError::NotFound)
}

pub async fn create(db: &PgPool, owner: Uuid, name: &str, description: &str) -> AppResult<Project> {
    let id = Uuid::new_v4();
    sqlx::query("INSERT INTO projects (id, owner_id, name, description) VALUES ($1, $2, $3, $4)")
        .bind(id)
        .bind(owner)
        .bind(name)
        .bind(description)
        .execute(db)
        .await?;
    find_readable(db, owner, id).await
}

pub async fn update(
    db: &PgPool,
    owner: Uuid,
    id: Uuid,
    name: Option<&str>,
    description: Option<&str>,
) -> AppResult<Project> {
    let result = sqlx::query(
        "UPDATE projects SET
            name = COALESCE($3, name),
            description = COALESCE($4, description),
            updated_at = now()
         WHERE id = $1 AND owner_id = $2",
    )
    .bind(id)
    .bind(owner)
    .bind(name)
    .bind(description)
    .execute(db)
    .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    find_readable(db, owner, id).await
}

/// Deletes the project and returns the storage keys of its media so the
/// caller can remove the files.
pub async fn delete(db: &PgPool, owner: Uuid, id: Uuid) -> AppResult<Vec<String>> {
    let mut tx = db.begin().await?;
    let keys: Vec<String> = sqlx::query_scalar(
        "SELECT m.storage_key FROM media m JOIN projects p ON p.id = m.project_id
         WHERE p.id = $1 AND p.owner_id = $2
         UNION ALL
         SELECT k FROM documents d JOIN projects p ON p.id = d.project_id,
             LATERAL (VALUES (d.content_key), (d.thumbnail_key)) AS v(k)
         WHERE p.id = $1 AND p.owner_id = $2 AND k IS NOT NULL",
    )
    .bind(id)
    .bind(owner)
    .fetch_all(&mut *tx)
    .await?;
    let result = sqlx::query("DELETE FROM projects WHERE id = $1 AND owner_id = $2")
        .bind(id)
        .bind(owner)
        .execute(&mut *tx)
        .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    tx.commit().await?;
    Ok(keys)
}

pub async fn touch(db: &PgPool, id: Uuid) -> AppResult<()> {
    sqlx::query("UPDATE projects SET updated_at = now() WHERE id = $1")
        .bind(id)
        .execute(db)
        .await?;
    Ok(())
}
