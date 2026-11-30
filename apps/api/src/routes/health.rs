use axum::{extract::State, http::StatusCode, Json};
use serde_json::{json, Value};

use crate::state::AppState;

/// `GET /health` — liveness plus a database check. Returns 503 when the
/// database is unreachable so local tooling can tell what is down.
pub async fn health(State(state): State<AppState>) -> (StatusCode, Json<Value>) {
    let db_ok = sqlx::query("SELECT 1").execute(&state.db).await.is_ok();
    let status = if db_ok {
        StatusCode::OK
    } else {
        StatusCode::SERVICE_UNAVAILABLE
    };
    (
        status,
        Json(json!({
            "status": if db_ok { "ok" } else { "degraded" },
            "version": env!("CARGO_PKG_VERSION"),
            "environment": state.config.env_name(),
            "checks": {
                "database": if db_ok { "ok" } else { "unavailable" },
                "aiProvider": if state.ai.is_configured() { "configured" } else { "not_configured" },
            }
        })),
    )
}
