use chrono::{DateTime, Duration, Utc};
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::AppResult;

#[derive(Debug, FromRow)]
pub struct Session {
    pub id: Uuid,
    pub user_id: Uuid,
}

pub async fn create(
    db: &PgPool,
    user_id: Uuid,
    token_hash: &str,
    user_agent: Option<&str>,
    ttl_hours: i64,
) -> AppResult<DateTime<Utc>> {
    let expires_at = Utc::now() + Duration::hours(ttl_hours);
    sqlx::query(
        "INSERT INTO sessions (id, user_id, token_hash, user_agent, expires_at)
         VALUES ($1, $2, $3, $4, $5)",
    )
    .bind(Uuid::new_v4())
    .bind(user_id)
    .bind(token_hash)
    .bind(user_agent.map(|ua| ua.chars().take(300).collect::<String>()))
    .bind(expires_at)
    .execute(db)
    .await?;
    Ok(expires_at)
}

/// Returns the session if it exists and has not expired; refreshes
/// `last_seen_at` at most once every 5 minutes.
pub async fn find_active(db: &PgPool, token_hash: &str) -> AppResult<Option<Session>> {
    Ok(sqlx::query_as(
        "WITH s AS (
            SELECT id, user_id, last_seen_at FROM sessions
            WHERE token_hash = $1 AND expires_at > now()
         ), touched AS (
            UPDATE sessions SET last_seen_at = now()
            WHERE id IN (SELECT id FROM s WHERE last_seen_at < now() - interval '5 minutes')
         )
         SELECT id, user_id FROM s",
    )
    .bind(token_hash)
    .fetch_optional(db)
    .await?)
}

pub async fn delete(db: &PgPool, id: Uuid) -> AppResult<()> {
    sqlx::query("DELETE FROM sessions WHERE id = $1")
        .bind(id)
        .execute(db)
        .await?;
    Ok(())
}

/// Signs the user out everywhere, optionally keeping the current session.
pub async fn delete_all_for_user<'e>(
    db: impl sqlx::PgExecutor<'e>,
    user_id: Uuid,
    keep: Option<Uuid>,
) -> AppResult<()> {
    sqlx::query("DELETE FROM sessions WHERE user_id = $1 AND ($2::uuid IS NULL OR id <> $2)")
        .bind(user_id)
        .bind(keep)
        .execute(db)
        .await?;
    Ok(())
}

pub async fn purge_expired(db: &PgPool) -> AppResult<u64> {
    let sessions = sqlx::query("DELETE FROM sessions WHERE expires_at < now()")
        .execute(db)
        .await?
        .rows_affected();
    let resets = sqlx::query(
        "DELETE FROM password_reset_tokens WHERE expires_at < now() - interval '1 day'",
    )
    .execute(db)
    .await?
    .rows_affected();
    Ok(sessions + resets)
}
