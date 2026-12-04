use axum::{
    extract::State,
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::{
    auth::{clear_session_cookie, password, session_cookie, token, AuthUser},
    error::{AppError, AppResult},
    extract::Json,
    modules::{catalog, education, password_resets, sessions, users, validation},
    rate_limit::ClientIp,
    state::AppState,
};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegisterBody {
    email: String,
    password: String,
    display_name: String,
    role: Option<String>,
    aula_invite: Option<AulaInvite>,
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum AulaInvite {
    Organization { code: String },
    Class { code: String },
}

#[derive(Deserialize)]
pub struct LoginBody {
    email: String,
    password: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SessionResponse {
    user: users::User,
    expires_at: DateTime<Utc>,
}

/// Creates a session and returns the user with a `Set-Cookie` header.
async fn start_session(
    state: &AppState,
    headers: &HeaderMap,
    user: users::User,
    status: StatusCode,
) -> AppResult<Response> {
    let raw = token::generate();
    let user_agent = headers
        .get(header::USER_AGENT)
        .and_then(|v| v.to_str().ok());
    let expires_at = sessions::create(
        &state.db,
        user.id,
        &token::hash(&raw),
        user_agent,
        state.config.session_ttl_hours,
    )
    .await?;
    let cookie = session_cookie(state, &raw, state.config.session_ttl_hours * 3600);
    Ok((
        status,
        [(header::SET_COOKIE, cookie)],
        Json(SessionResponse { user, expires_at }),
    )
        .into_response())
}

/// `POST /api/v1/auth/register`
pub async fn register(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    headers: HeaderMap,
    Json(body): Json<RegisterBody>,
) -> AppResult<Response> {
    state.auth_limiter.check("register", ip)?;
    let email = validation::normalize_email(&body.email)?;
    validation::password(&body.password)?;
    let display_name = validation::text("displayName", &body.display_name, 1, 80)?;
    let role = validation::one_of(
        "role",
        body.role
            .as_deref()
            .unwrap_or(if body.aula_invite.is_some() {
                "student"
            } else {
                "creator"
            }),
        users::ROLES,
    )?;

    if body.aula_invite.is_some() && role != "student" {
        return Err(AppError::Validation(
            "Le code Aula à l’inscription est réservé au profil élève.".into(),
        ));
    }

    let hash = password::hash_async(body.password).await?;
    let mut tx = state.db.begin().await?;
    let user = users::create(&mut *tx, &email, &hash, &display_name, &role).await?;
    match body.aula_invite {
        Some(AulaInvite::Organization { code }) => {
            education::join_org_by_code(&mut tx, user.id, &education::normalize_join_code(&code)?)
                .await?;
        }
        Some(AulaInvite::Class { code }) => {
            education::join_class_by_code(
                &mut tx,
                user.id,
                &education::normalize_join_code(&code)?,
            )
            .await?;
        }
        None => {}
    }
    tx.commit().await?;
    start_session(&state, &headers, user, StatusCode::CREATED).await
}

/// `POST /api/v1/auth/login`
pub async fn login(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    headers: HeaderMap,
    Json(body): Json<LoginBody>,
) -> AppResult<Response> {
    state.auth_limiter.check("login", ip)?;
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
    start_session(&state, &headers, user, StatusCode::OK).await
}

/// `POST /api/v1/auth/logout` — ends the current session.
pub async fn logout(State(state): State<AppState>, auth: Option<AuthUser>) -> AppResult<Response> {
    if let Some(auth) = auth {
        sessions::delete(&state.db, auth.session_id).await?;
    }
    Ok((
        StatusCode::NO_CONTENT,
        [(header::SET_COOKIE, clear_session_cookie(&state))],
    )
        .into_response())
}

/// `POST /api/v1/auth/logout-all` — ends every session of the user.
pub async fn logout_all(State(state): State<AppState>, auth: AuthUser) -> AppResult<Response> {
    sessions::delete_all_for_user(&state.db, auth.id, None).await?;
    Ok((
        StatusCode::NO_CONTENT,
        [(header::SET_COOKIE, clear_session_cookie(&state))],
    )
        .into_response())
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
    gallery_public: Option<bool>,
    default_image_model: Option<String>,
    default_video_model: Option<String>,
    default_upscale_model: Option<String>,
    ui_preferences: Option<serde_json::Value>,
}

fn validate_model_choice(field: &str, id: &str, expected_kind: &str) -> AppResult<String> {
    let trimmed = id.trim();
    match catalog::find(trimmed) {
        Some(spec) if spec.kind == expected_kind => Ok(trimmed.to_owned()),
        _ => Err(AppError::Validation(format!(
            "{field} must be a valid {expected_kind} model"
        ))),
    }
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
    let default_image_model = body
        .default_image_model
        .as_deref()
        .map(|v| validate_model_choice("defaultImageModel", v, "image"))
        .transpose()?;
    let default_video_model = body
        .default_video_model
        .as_deref()
        .map(|v| validate_model_choice("defaultVideoModel", v, "video"))
        .transpose()?;
    let default_upscale_model = body
        .default_upscale_model
        .as_deref()
        .map(|v| validate_model_choice("defaultUpscaleModel", v, "upscale"))
        .transpose()?;
    let ui_preferences = body
        .ui_preferences
        .as_ref()
        .map(users::validate_ui_preferences)
        .transpose()?;
    Ok(Json(
        users::update_profile(
            &state.db,
            auth.id,
            users::ProfilePatch {
                display_name: display_name.as_deref(),
                role: role.as_deref(),
                gallery_public: body.gallery_public,
                default_image_model: default_image_model.as_deref(),
                default_video_model: default_video_model.as_deref(),
                default_upscale_model: default_upscale_model.as_deref(),
                ui_preferences: ui_preferences.as_ref(),
            },
        )
        .await?,
    ))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChangePasswordBody {
    current_password: String,
    new_password: String,
}

/// `POST /api/v1/auth/password/change` — signs out the user's other sessions.
pub async fn change_password(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    auth: AuthUser,
    Json(body): Json<ChangePasswordBody>,
) -> AppResult<StatusCode> {
    state.auth_limiter.check("password-change", ip)?;
    validation::password(&body.new_password)?;
    let stored = users::password_hash(&state.db, auth.id).await?;
    if !password::verify_async(body.current_password, stored).await {
        return Err(AppError::InvalidCredentials);
    }
    let hash = password::hash_async(body.new_password).await?;
    users::set_password(&state.db, auth.id, &hash).await?;
    sessions::delete_all_for_user(&state.db, auth.id, Some(auth.session_id)).await?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
pub struct ForgotBody {
    email: String,
}

/// `POST /api/v1/auth/password/forgot` — always 202, whether or not the
/// email exists. The link points to `PUBLIC_APP_URL/reset-password?token=…`.
pub async fn forgot_password(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    Json(body): Json<ForgotBody>,
) -> AppResult<(StatusCode, Json<serde_json::Value>)> {
    state.auth_limiter.check("password-forgot", ip)?;
    let email = validation::normalize_email(&body.email)?;
    let mailer = state.mailer.clone().ok_or_else(|| {
        AppError::ServiceUnavailable("password reset email is unavailable".into())
    })?;
    // Keep database lookups and delivery latency out of the public response.
    tokio::spawn(async move {
        let result: AppResult<()> = async {
            if let Some(user_id) = users::id_by_email(&state.db, &email).await? {
                let raw = token::generate();
                password_resets::create(&state.db, user_id, &token::hash(&raw)).await?;
                let link = format!("{}/reset-password?token={raw}", state.config.public_app_url);
                mailer.send_password_reset(&email, &link).await?;
            }
            Ok(())
        }
        .await;
        if let Err(error) = result {
            tracing::error!(%error, "password reset email could not be sent");
        }
    });
    Ok((StatusCode::ACCEPTED, Json(json!({ "status": "accepted" }))))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResetBody {
    token: String,
    new_password: String,
}

/// `POST /api/v1/auth/password/reset` — single-use token, signs out everywhere.
pub async fn reset_password(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    Json(body): Json<ResetBody>,
) -> AppResult<StatusCode> {
    state.auth_limiter.check("password-reset", ip)?;
    validation::password(&body.new_password)?;
    let mut tx = state.db.begin().await?;
    let user_id = password_resets::consume(&mut tx, &token::hash(body.token.trim()))
        .await?
        .ok_or_else(|| AppError::Validation("invalid or expired reset token".into()))?;
    let hash = password::hash_async(body.new_password).await?;
    users::set_password(&mut *tx, user_id, &hash).await?;
    sessions::delete_all_for_user(&mut *tx, user_id, None).await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

fn dummy_hash() -> &'static str {
    use std::sync::OnceLock;
    static HASH: OnceLock<String> = OnceLock::new();
    HASH.get_or_init(|| password::hash("timing-equalization-placeholder").unwrap_or_default())
}
