use std::time::Duration;

use chrono::{DateTime, Utc};
use serde::Serialize;
use serde_json::Value;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::{AppError, AppResult};

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct GenerationJob {
    pub id: Uuid,
    pub project_id: Option<Uuid>,
    pub kind: String,
    pub model: String,
    pub prompt: String,
    pub options: Value,
    pub status: String,
    pub error: Option<String>,
    pub provider: Option<String>,
    /// Who paid: "user" | "organization" | "class" (None for older jobs).
    pub billing_scope: Option<String>,
    pub billing_scope_id: Option<Uuid>,
    pub credits_estimated: f64,
    /// Actual charge reported by the provider once the job succeeded.
    pub credits_used: Option<f64>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

/// Job as seen by the background worker.
#[derive(Debug, FromRow)]
pub struct PendingJob {
    pub id: Uuid,
    pub owner_id: Uuid,
    pub project_id: Option<Uuid>,
    pub kind: String,
    pub model: String,
    pub provider_task_id: String,
    pub attempts: i32,
    pub created_at: DateTime<Utc>,
    /// Key that pays for the job; `None` once that key was deleted.
    pub key_id: Option<Uuid>,
}

const COLUMNS: &str = "id, project_id, kind, model, prompt, options, status, error, provider,
    billing_scope, billing_scope_id, credits_estimated, credits_used, created_at, updated_at";

pub struct NewJob<'a> {
    pub billing: crate::modules::billing::Scope,
    pub key_id: Uuid,
    pub credits_estimated: f64,
    pub owner: Uuid,
    pub project_id: Uuid,
    pub kind: &'a str,
    pub model: &'a str,
    pub prompt: &'a str,
    pub options: Value,
    pub provider: &'a str,
}

pub async fn insert(db: impl sqlx::PgExecutor<'_>, job: NewJob<'_>) -> AppResult<Uuid> {
    let id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO generation_jobs (id, owner_id, project_id, kind, model, prompt, options, provider,
            billing_scope, billing_scope_id, key_id, credits_estimated)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)",
    )
    .bind(id)
    .bind(job.owner)
    .bind(job.project_id)
    .bind(job.kind)
    .bind(job.model)
    .bind(job.prompt)
    .bind(job.options)
    .bind(job.provider)
    .bind(job.billing.kind_str())
    .bind(job.billing.id)
    .bind(job.key_id)
    .bind(job.credits_estimated)
    .execute(db)
    .await?;
    Ok(id)
}

pub async fn mark_submitted(
    db: &PgPool,
    id: Uuid,
    task_id: &str,
    first_poll: Duration,
) -> AppResult<()> {
    sqlx::query(
        "UPDATE generation_jobs SET status = 'running', provider_task_id = $2,
            next_poll_at = now() + make_interval(secs => $3), updated_at = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(task_id)
    .bind(first_poll.as_secs_f64())
    .execute(db)
    .await?;
    Ok(())
}

pub async fn mark_failed(db: &PgPool, id: Uuid, error: &str) -> AppResult<()> {
    sqlx::query(
        "UPDATE generation_jobs SET status = 'failed', error = $2, next_poll_at = NULL, updated_at = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(error)
    .execute(db)
    .await?;
    Ok(())
}

/// `credits`: the provider's actual charge, when it reports one.
pub async fn mark_succeeded(db: &PgPool, id: Uuid, credits: Option<f64>) -> AppResult<()> {
    sqlx::query(
        "UPDATE generation_jobs SET status = 'succeeded', error = NULL, next_poll_at = NULL,
            credits_used = COALESCE($2, credits_used), updated_at = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(credits)
    .execute(db)
    .await?;
    Ok(())
}

pub async fn schedule_next_poll(db: &PgPool, id: Uuid, delay: Duration) -> AppResult<()> {
    sqlx::query(
        "UPDATE generation_jobs SET attempts = attempts + 1,
            next_poll_at = now() + make_interval(secs => $2), updated_at = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(delay.as_secs_f64())
    .execute(db)
    .await?;
    Ok(())
}

/// Claims due jobs. The claim pushes `next_poll_at` forward so a second
/// worker (or a slow iteration) does not process the same job twice.
pub async fn claim_due(db: &PgPool, limit: i64) -> AppResult<Vec<PendingJob>> {
    Ok(sqlx::query_as(
        "UPDATE generation_jobs SET next_poll_at = now() + interval '2 minutes'
         WHERE id IN (
            SELECT id FROM generation_jobs
            WHERE status = 'running' AND provider_task_id IS NOT NULL AND next_poll_at <= now()
            ORDER BY next_poll_at LIMIT $1
            FOR UPDATE SKIP LOCKED)
         RETURNING id, owner_id, project_id, kind, model, provider_task_id, attempts, created_at, key_id",
    )
    .bind(limit)
    .fetch_all(db)
    .await?)
}

pub async fn list(
    db: &PgPool,
    owner: Uuid,
    project_id: Option<Uuid>,
) -> AppResult<Vec<GenerationJob>> {
    Ok(sqlx::query_as(&format!(
        "SELECT {COLUMNS} FROM generation_jobs
         WHERE owner_id = $1 AND ($2::uuid IS NULL OR project_id = $2)
         ORDER BY created_at DESC LIMIT 100"
    ))
    .bind(owner)
    .bind(project_id)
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
