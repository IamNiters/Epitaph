use axum::{extract::State, http::StatusCode, Json};
use serde_json::{json, Value};

use crate::state::AppState;

/// `GET /health` — liveness plus database and storage checks. Returns 503
/// when a dependency is down so local tooling can tell what is broken.
pub async fn health(State(state): State<AppState>) -> (StatusCode, Json<Value>) {
    let (db_ok, storage_ok) = tokio::join!(
        async { sqlx::query("SELECT 1").execute(&state.db).await.is_ok() },
        state.storage.check()
    );
    let healthy = db_ok && storage_ok;
    let up = |ok: bool| if ok { "ok" } else { "unavailable" };
    (
        if healthy {
            StatusCode::OK
        } else {
            StatusCode::SERVICE_UNAVAILABLE
        },
        Json(json!({
            "status": if healthy { "ok" } else { "degraded" },
            "version": env!("CARGO_PKG_VERSION"),
            "environment": state.config.env_name(),
            "checks": {
                "database": up(db_ok),
                "storage": { "backend": state.storage.backend(), "status": up(storage_ok) },
                "aiProvider": state.ai.name(),
                "providerKeys": if state.secrets.is_some() { "enabled" } else { "disabled" },
            }
        })),
    )
}
