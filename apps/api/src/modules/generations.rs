use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::{AppError, AppResult};

pub const KINDS: &[&str] = &["image", "video", "upscale"];

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct GenerationJob {
    pub id: Uuid,
    pub project_id: Option<Uuid>,
    pub kind: String,
    pub model: String,
    pub prompt: String,
    pub status: String,
    pub error: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

const COLUMNS: &str = "id, project_id, kind, model, prompt, status, error, created_at, updated_at";

pub async fn insert(
    db: &PgPool,
    owner: Uuid,
    project_id: Option<Uuid>,
    kind: &str,
    model: &str,
    prompt: &str,
) -> AppResult<GenerationJob> {
    Ok(sqlx::query_as(&format!(
        "INSERT INTO generation_jobs (id, owner_id, project_id, kind, model, prompt)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING {COLUMNS}"
    ))
    .bind(Uuid::new_v4())
    .bind(owner)
    .bind(project_id)
    .bind(kind)
    .bind(model)
    .bind(prompt)
    .fetch_one(db)
    .await?)
}

pub async fn mark_failed(db: &PgPool, id: Uuid, error: &str) -> AppResult<()> {
    sqlx::query("UPDATE generation_jobs SET status = 'failed', error = $2, updated_at = now() WHERE id = $1")
        .bind(id)
        .bind(error)
        .execute(db)
        .await?;
    Ok(())
}

pub async fn list(db: &PgPool, owner: Uuid) -> AppResult<Vec<GenerationJob>> {
    Ok(sqlx::query_as(&format!(
        "SELECT {COLUMNS} FROM generation_jobs WHERE owner_id = $1 ORDER BY created_at DESC LIMIT 100"
    ))
    .bind(owner)
    .fetch_all(db)
    .await?)
}

pub async fn find(db: &PgPool, owner: Uuid, id: Uuid) -> AppResult<GenerationJob> {
    sqlx::query_as(&format!(
        "SELECT {COLUMNS} FROM generation_jobs WHERE id = $1 AND owner_id = $2"
    ))
    .bind(id)
    .bind(owner)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}
