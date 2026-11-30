use axum::{
    extract::{Query, State},
    http::StatusCode,
};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use uuid::Uuid;

use crate::{
    adapters::ai::GenerationRequest,
    auth::AuthUser,
    error::{AppError, AppResult},
    extract::{Json, Path},
    modules::{catalog, generations, media, projects, validation},
    state::AppState,
};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateBody {
    model: String,
    #[serde(default)]
    prompt: String,
    project_id: Uuid,
    options: Option<Map<String, Value>>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JobView {
    #[serde(flatten)]
    job: generations::GenerationJob,
    /// Media produced by the job (empty until it succeeds).
    outputs: Vec<media::Media>,
}

/// `POST /api/v1/generations` — submits to the provider and returns
/// `202` with a `running` job. Poll `GET /generations/{id}` until
/// `succeeded` (outputs are then in the project's media) or `failed`.
pub async fn create(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(body): Json<CreateBody>,
) -> AppResult<(StatusCode, Json<JobView>)> {
    let model = catalog::find(&body.model)
        .ok_or_else(|| AppError::Validation(format!("unknown model '{}'", body.model)))?;
    let prompt = validation::text(
        "prompt",
        &body.prompt,
        usize::from(model.prompt_required),
        4000,
    )?;
    let options = catalog::resolve_options(model, body.options.as_ref())?;
    projects::ensure_owned(&state.db, auth.id, body.project_id).await?;

    let Some(provider) = state.ai.name().filter(|_| state.ai.supports(model.id)) else {
        return Err(AppError::ServiceUnavailable(
            "AI generation is not available: no provider is configured for this model".into(),
        ));
    };

    let job_id = generations::insert(
        &state.db,
        generations::NewJob {
            owner: auth.id,
            project_id: body.project_id,
            kind: model.kind,
            model: model.id,
            prompt: &prompt,
            options: serde_json::to_value(&options).map_err(anyhow::Error::from)?,
            provider,
        },
    )
    .await?;

    let request = GenerationRequest {
        model: model.id.to_owned(),
        prompt,
        options,
    };
    match state.ai.submit(&request).await {
        Ok(task_id) => {
            generations::mark_submitted(
                &state.db,
                job_id,
                &task_id,
                state.config.generation_poll_interval,
            )
            .await?;
        }
        Err(e) => {
            generations::mark_failed(&state.db, job_id, &e.to_string()).await?;
            return Err(e.into());
        }
    }

    let job = generations::find(&state.db, auth.id, job_id).await?;
    Ok((
        StatusCode::ACCEPTED,
        Json(JobView {
            job,
            outputs: vec![],
        }),
    ))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListQuery {
    project_id: Option<Uuid>,
}

/// `GET /api/v1/generations?projectId=`
pub async fn list(
    State(state): State<AppState>,
    auth: AuthUser,
    Query(query): Query<ListQuery>,
) -> AppResult<Json<Vec<generations::GenerationJob>>> {
    Ok(Json(
        generations::list(&state.db, auth.id, query.project_id).await?,
    ))
}

/// `GET /api/v1/generations/{id}`
pub async fn get(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<JobView>> {
    let job = generations::find(&state.db, auth.id, id).await?;
    let outputs = media::list_for_job(&state.db, job.id).await?;
    Ok(Json(JobView { job, outputs }))
}
