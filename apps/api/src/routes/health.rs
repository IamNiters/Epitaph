use axum::Json;
use axum::extract::State;
use serde::Serialize;

use crate::state::AppState;

#[derive(Serialize)]
pub struct HealthResponse {
    pub status: &'static str,
    pub version: &'static str,
    pub environment: &'static str,
}

/// `GET /health` : indique que le processus répond.
///
/// Ne vérifie aucune dépendance externe pour l'instant ; une route de
/// disponibilité distincte vérifiera PostgreSQL quand il sera branché.
pub async fn health(State(state): State<AppState>) -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok",
        version: env!("CARGO_PKG_VERSION"),
        environment: state.config.env.as_str(),
    })
}
