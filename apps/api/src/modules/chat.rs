use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::AppResult;

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct ChatMessage {
    pub id: Uuid,
    pub project_id: Option<Uuid>,
    pub role: String,
    pub content: String,
    pub suggested_prompt: Option<String>,
    pub created_at: DateTime<Utc>,
}

const COLUMNS: &str = "id, project_id, role, content, suggested_prompt, created_at";

pub async fn list(
    db: &PgPool,
    user_id: Uuid,
    project_id: Option<Uuid>,
) -> AppResult<Vec<ChatMessage>> {
    Ok(sqlx::query_as(&format!(
        "SELECT * FROM (
             SELECT {COLUMNS} FROM chat_messages
             WHERE user_id = $1 AND project_id IS NOT DISTINCT FROM $2
             ORDER BY created_at DESC LIMIT 80
         ) latest ORDER BY created_at ASC"
    ))
    .bind(user_id)
    .bind(project_id)
    .fetch_all(db)
    .await?)
}

pub async fn insert(
    db: &PgPool,
    user_id: Uuid,
    project_id: Option<Uuid>,
    role: &str,
    content: &str,
    suggested_prompt: Option<&str>,
) -> AppResult<ChatMessage> {
    Ok(sqlx::query_as(&format!(
        "INSERT INTO chat_messages (id, user_id, project_id, role, content, suggested_prompt)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING {COLUMNS}"
    ))
    .bind(Uuid::new_v4())
    .bind(user_id)
    .bind(project_id)
    .bind(role)
    .bind(content)
    .bind(suggested_prompt)
    .fetch_one(db)
    .await?)
}

pub async fn clear(db: &PgPool, user_id: Uuid, project_id: Option<Uuid>) -> AppResult<()> {
    sqlx::query(
        "DELETE FROM chat_messages
         WHERE user_id = $1 AND project_id IS NOT DISTINCT FROM $2",
    )
    .bind(user_id)
    .bind(project_id)
    .execute(db)
    .await?;
    Ok(())
}
