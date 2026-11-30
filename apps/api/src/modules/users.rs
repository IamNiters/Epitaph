use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::{conflict_on_unique, AppError, AppResult};

pub const ROLES: &[&str] = &["student", "teacher", "creator"];

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct User {
    pub id: Uuid,
    pub email: String,
    pub display_name: String,
    pub role: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(FromRow)]
pub struct Credentials {
    pub id: Uuid,
    pub password_hash: String,
}

const COLUMNS: &str = "id, email, display_name, role, created_at, updated_at";

pub async fn create(
    db: &PgPool,
    email: &str,
    password_hash: &str,
    display_name: &str,
    role: &str,
) -> AppResult<User> {
    sqlx::query_as(&format!(
        "INSERT INTO users (id, email, password_hash, display_name, role)
         VALUES ($1, $2, $3, $4, $5) RETURNING {COLUMNS}"
    ))
    .bind(Uuid::new_v4())
    .bind(email)
    .bind(password_hash)
    .bind(display_name)
    .bind(role)
    .fetch_one(db)
    .await
    .map_err(|e| conflict_on_unique(e, "an account with this email already exists"))
}

pub async fn credentials_by_email(db: &PgPool, email: &str) -> AppResult<Option<Credentials>> {
    Ok(
        sqlx::query_as("SELECT id, password_hash FROM users WHERE email = $1")
            .bind(email)
            .fetch_optional(db)
            .await?,
    )
}

pub async fn find(db: &PgPool, id: Uuid) -> AppResult<User> {
    sqlx::query_as(&format!("SELECT {COLUMNS} FROM users WHERE id = $1"))
        .bind(id)
        .fetch_optional(db)
        .await?
        // A valid token for a deleted account is treated as unauthenticated.
        .ok_or(AppError::Unauthorized)
}

pub async fn update_profile(
    db: &PgPool,
    id: Uuid,
    display_name: Option<&str>,
    role: Option<&str>,
) -> AppResult<User> {
    sqlx::query_as(&format!(
        "UPDATE users SET
            display_name = COALESCE($2, display_name),
            role = COALESCE($3, role),
            updated_at = now()
         WHERE id = $1 RETURNING {COLUMNS}"
    ))
    .bind(id)
    .bind(display_name)
    .bind(role)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::Unauthorized)
}
