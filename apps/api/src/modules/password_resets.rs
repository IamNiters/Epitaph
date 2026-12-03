use chrono::{Duration, Utc};
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

use crate::error::AppResult;

pub const TTL_MINUTES: i64 = 60;

/// Stores a new reset token and invalidates older unused ones for this user.
pub async fn create(db: &PgPool, user_id: Uuid, token_hash: &str) -> AppResult<()> {
    let mut tx = db.begin().await?;
    sqlx::query(
        "UPDATE password_reset_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL",
    )
    .bind(user_id)
    .execute(&mut *tx)
    .await?;
    sqlx::query(
        "INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at)
         VALUES ($1, $2, $3, $4)",
    )
    .bind(Uuid::new_v4())
    .bind(user_id)
    .bind(token_hash)
    .bind(Utc::now() + Duration::minutes(TTL_MINUTES))
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(())
}

/// Marks the token as used and returns its user, if valid. Single use.
pub async fn consume(db: &mut PgConnection, token_hash: &str) -> AppResult<Option<Uuid>> {
    Ok(sqlx::query_scalar(
        "UPDATE password_reset_tokens SET used_at = now()
         WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
         RETURNING user_id",
    )
    .bind(token_hash)
    .fetch_optional(db)
    .await?)
}
