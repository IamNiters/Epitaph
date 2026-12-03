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
    pub gallery_public: bool,
    pub default_image_model: String,
    pub default_video_model: String,
    pub default_upscale_model: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(FromRow)]
pub struct Credentials {
    pub id: Uuid,
    pub password_hash: String,
}

const COLUMNS: &str = "id, email, display_name, role, gallery_public, default_image_model, default_video_model, default_upscale_model, created_at, updated_at";

pub async fn create<'e>(
    db: impl sqlx::PgExecutor<'e>,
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

pub struct ProfilePatch<'a> {
    pub display_name: Option<&'a str>,
    pub role: Option<&'a str>,
    pub gallery_public: Option<bool>,
    pub default_image_model: Option<&'a str>,
    pub default_video_model: Option<&'a str>,
    pub default_upscale_model: Option<&'a str>,
}

pub async fn update_profile(db: &PgPool, id: Uuid, patch: ProfilePatch<'_>) -> AppResult<User> {
    sqlx::query_as(&format!(
        "UPDATE users SET
            display_name = COALESCE($2, display_name),
            role = COALESCE($3, role),
            gallery_public = COALESCE($4, gallery_public),
            default_image_model = COALESCE($5, default_image_model),
            default_video_model = COALESCE($6, default_video_model),
            default_upscale_model = COALESCE($7, default_upscale_model),
            updated_at = now()
         WHERE id = $1 RETURNING {COLUMNS}"
    ))
    .bind(id)
    .bind(patch.display_name)
    .bind(patch.role)
    .bind(patch.gallery_public)
    .bind(patch.default_image_model)
    .bind(patch.default_video_model)
    .bind(patch.default_upscale_model)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::Unauthorized)
}

pub async fn id_by_email(db: &PgPool, email: &str) -> AppResult<Option<Uuid>> {
    Ok(sqlx::query_scalar("SELECT id FROM users WHERE email = $1")
        .bind(email)
        .fetch_optional(db)
        .await?)
}

pub async fn password_hash(db: &PgPool, id: Uuid) -> AppResult<String> {
    sqlx::query_scalar("SELECT password_hash FROM users WHERE id = $1")
        .bind(id)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::Unauthorized)
}

pub async fn set_password<'e>(
    db: impl sqlx::PgExecutor<'e>,
    id: Uuid,
    password_hash: &str,
) -> AppResult<()> {
    sqlx::query("UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1")
        .bind(id)
        .bind(password_hash)
        .execute(db)
        .await?;
    Ok(())
}
