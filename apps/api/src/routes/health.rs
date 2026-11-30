use axum::Json;
use axum::extract::State;
use serde::Serialize;

use crate::error::AppError;
use crate::state::AppState;

#[derive(Serialize)]
pub struct HealthResponse {
    pub status: &'static str,
    pub version: &'static str,
    pub environment: &'static str,
}

/// `GET /health` : indique que le processus répond.
///
/// Ne vérifie aucune dépendance : sert à savoir si le processus est vivant.
/// Pour savoir s'il peut servir du trafic, voir [`ready`].
pub async fn health(State(state): State<AppState>) -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok",
        version: env!("CARGO_PKG_VERSION"),
        environment: state.config.env.as_str(),
    })
}

#[derive(Serialize)]
pub struct ReadyResponse {
    pub status: &'static str,
}

/// `GET /ready` : 200 si toutes les bases répondent, 503 sinon.
pub async fn ready(State(state): State<AppState>) -> Result<Json<ReadyResponse>, AppError> {
    state
        .db
        .ping()
        .await
        .map_err(|e| AppError::Unavailable(format!("PostgreSQL : {e}")))?;
    Ok(Json(ReadyResponse { status: "ready" }))
}
