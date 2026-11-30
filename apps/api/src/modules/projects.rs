use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::{AppError, AppResult};

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: Uuid,
    pub name: String,
    pub description: String,
    pub media_count: i64,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

const SELECT: &str = "SELECT p.id, p.name, p.description,
        (SELECT COUNT(*) FROM media m WHERE m.project_id = p.id) AS media_count,
        p.created_at, p.updated_at
    FROM projects p";

pub async fn list(db: &PgPool, owner: Uuid) -> AppResult<Vec<Project>> {
    Ok(sqlx::query_as(&format!(
        "{SELECT} WHERE p.owner_id = $1 ORDER BY p.updated_at DESC"
    ))
    .bind(owner)
    .fetch_all(db)
    .await?)
}

pub async fn find(db: &PgPool, owner: Uuid, id: Uuid) -> AppResult<Project> {
    sqlx::query_as(&format!("{SELECT} WHERE p.id = $1 AND p.owner_id = $2"))
        .bind(id)
        .bind(owner)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::NotFound)
}

/// Ensures the project exists and belongs to `owner` (404 otherwise, so
/// other users' project ids are not disclosed).
pub async fn ensure_owned(db: &PgPool, owner: Uuid, id: Uuid) -> AppResult<()> {
    let exists: bool =
        sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM projects WHERE id = $1 AND owner_id = $2)")
            .bind(id)
            .bind(owner)
            .fetch_one(db)
            .await?;
    if exists {
        Ok(())
    } else {
        Err(AppError::NotFound)
    }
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
    find(db, owner, id).await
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
    find(db, owner, id).await
}

/// Deletes the project and returns the storage keys of its media so the
/// caller can remove the files.
pub async fn delete(db: &PgPool, owner: Uuid, id: Uuid) -> AppResult<Vec<String>> {
    let mut tx = db.begin().await?;
    let keys: Vec<String> = sqlx::query_scalar(
        "SELECT m.storage_key FROM media m JOIN projects p ON p.id = m.project_id
         WHERE p.id = $1 AND p.owner_id = $2",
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
