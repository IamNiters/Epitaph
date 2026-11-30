use axum::{extract::State, http::StatusCode};
use serde::Deserialize;
use uuid::Uuid;

use crate::{
    adapters::ai::GenerationRequest,
    auth::AuthUser,
    error::{AppError, AppResult},
    extract::{Json, Path},
    modules::{generations, projects, validation},
    state::AppState,
};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateBody {
    kind: String,
    model: String,
    prompt: String,
    project_id: Option<Uuid>,
}

/// `POST /api/v1/generations` — returns 503 until a real provider adapter
/// is configured; no result is ever simulated.
pub async fn create(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(body): Json<CreateBody>,
) -> AppResult<(StatusCode, Json<generations::GenerationJob>)> {
    let kind = validation::one_of("kind", &body.kind, generations::KINDS)?;
    let model = validation::text("model", &body.model, 1, 100)?;
    let prompt = validation::text("prompt", &body.prompt, 1, 4000)?;
    if let Some(project_id) = body.project_id {
        projects::ensure_owned(&state.db, auth.id, project_id).await?;
    }

    if !state.ai.is_configured() {
        return Err(AppError::ServiceUnavailable(
            "AI generation is not available yet: no provider is configured on the server".into(),
        ));
    }

    let job =
        generations::insert(&state.db, auth.id, body.project_id, &kind, &model, &prompt).await?;

    let (db, ai, job_id) = (state.db.clone(), state.ai.clone(), job.id);
    tokio::spawn(async move {
        let request = GenerationRequest {
            job_id,
            kind,
            model,
            prompt,
        };
        if let Err(e) = ai.submit(request).await {
            tracing::error!(error = ?e, %job_id, "generation submit failed");
            let _ = generations::mark_failed(&db, job_id, "provider rejected the request").await;
        }
    });

    Ok((StatusCode::ACCEPTED, Json(job)))
}

/// `GET /api/v1/generations`
pub async fn list(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<Vec<generations::GenerationJob>>> {
    Ok(Json(generations::list(&state.db, auth.id).await?))
}

/// `GET /api/v1/generations/{id}`
pub async fn get(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<generations::GenerationJob>> {
    Ok(Json(generations::find(&state.db, auth.id, id).await?))
}
