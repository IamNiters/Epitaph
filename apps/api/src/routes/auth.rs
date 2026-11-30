use axum::{extract::State, http::StatusCode};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use crate::{
    auth::{password, AuthUser},
    error::{AppError, AppResult},
    extract::Json,
    modules::{users, validation},
    state::AppState,
};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegisterBody {
    email: String,
    password: String,
    display_name: String,
    role: Option<String>,
}

#[derive(Deserialize)]
pub struct LoginBody {
    email: String,
    password: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthResponse {
    token: String,
    token_type: &'static str,
    expires_at: DateTime<Utc>,
    user: users::User,
}

fn auth_response(state: &AppState, user: users::User) -> AppResult<AuthResponse> {
    let issued = state.jwt.issue(user.id)?;
    Ok(AuthResponse {
        token: issued.token,
        token_type: "Bearer",
        expires_at: issued.expires_at,
        user,
    })
}

/// `POST /api/v1/auth/register`
pub async fn register(
    State(state): State<AppState>,
    Json(body): Json<RegisterBody>,
) -> AppResult<(StatusCode, Json<AuthResponse>)> {
    let email = validation::normalize_email(&body.email)?;
    validation::password(&body.password)?;
    let display_name = validation::text("displayName", &body.display_name, 1, 80)?;
    let role = validation::one_of(
        "role",
        body.role.as_deref().unwrap_or("creator"),
        users::ROLES,
    )?;

    let hash = password::hash_async(body.password).await?;
    let user = users::create(&state.db, &email, &hash, &display_name, &role).await?;
    Ok((StatusCode::CREATED, Json(auth_response(&state, user)?)))
}

/// `POST /api/v1/auth/login`
pub async fn login(
    State(state): State<AppState>,
    Json(body): Json<LoginBody>,
) -> AppResult<Json<AuthResponse>> {
    let email =
        validation::normalize_email(&body.email).map_err(|_| AppError::InvalidCredentials)?;
    let creds = users::credentials_by_email(&state.db, &email).await?;

    // Verify against a dummy hash when the user does not exist, so response
    // time does not reveal which emails are registered.
    let (user_id, stored_hash) = match creds {
        Some(c) => (Some(c.id), c.password_hash),
        None => (None, dummy_hash().to_owned()),
    };
    let ok = password::verify_async(body.password, stored_hash).await;
    let user_id = match (ok, user_id) {
        (true, Some(id)) => id,
        _ => return Err(AppError::InvalidCredentials),
    };

    let user = users::find(&state.db, user_id).await?;
    Ok(Json(auth_response(&state, user)?))
}

/// `GET /api/v1/auth/me`
pub async fn me(State(state): State<AppState>, auth: AuthUser) -> AppResult<Json<users::User>> {
    Ok(Json(users::find(&state.db, auth.id).await?))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateMeBody {
    display_name: Option<String>,
    role: Option<String>,
}

/// `PATCH /api/v1/auth/me`
pub async fn update_me(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(body): Json<UpdateMeBody>,
) -> AppResult<Json<users::User>> {
    let display_name = body
        .display_name
        .as_deref()
        .map(|v| validation::text("displayName", v, 1, 80))
        .transpose()?;
    let role = body
        .role
        .as_deref()
        .map(|v| validation::one_of("role", v, users::ROLES))
        .transpose()?;
    Ok(Json(
        users::update_profile(&state.db, auth.id, display_name.as_deref(), role.as_deref()).await?,
    ))
}

fn dummy_hash() -> &'static str {
    use std::sync::OnceLock;
    static HASH: OnceLock<String> = OnceLock::new();
    HASH.get_or_init(|| password::hash("timing-equalization-placeholder").unwrap_or_default())
}
