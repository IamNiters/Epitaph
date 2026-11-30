use sqlx::PgPool;
use uuid::Uuid;

use crate::error::AppResult;

pub const AUDIENCES: &[&str] = &["student", "teacher", "institution", "creator", "other"];

/// Idempotent: registering the same email twice is not an error, and the
/// response never reveals whether the email was already on the list.
pub async fn join(db: &PgPool, email: &str, audience: &str) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO waitlist_entries (id, email, audience) VALUES ($1, $2, $3)
         ON CONFLICT (email) DO NOTHING",
    )
    .bind(Uuid::new_v4())
    .bind(email)
    .bind(audience)
    .execute(db)
    .await?;
    Ok(())
}
