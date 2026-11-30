use axum::{extract::State, http::StatusCode};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::{
    error::AppResult,
    extract::Json,
    modules::{validation, waitlist},
    rate_limit::ClientIp,
    state::AppState,
};

#[derive(Deserialize)]
pub struct JoinBody {
    email: String,
    audience: Option<String>,
}

/// `POST /api/v1/waitlist` — public endpoint for the landing page CTAs.
pub async fn join(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    Json(body): Json<JoinBody>,
) -> AppResult<(StatusCode, Json<Value>)> {
    state.auth_limiter.check("waitlist", ip)?;
    let email = validation::normalize_email(&body.email)?;
    let audience = validation::one_of(
        "audience",
        body.audience.as_deref().unwrap_or("other"),
        waitlist::AUDIENCES,
    )?;
    waitlist::join(&state.db, &email, &audience).await?;
    Ok((
        StatusCode::ACCEPTED,
        Json(json!({ "status": "registered" })),
    ))
}
