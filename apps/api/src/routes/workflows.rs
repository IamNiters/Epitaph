use axum::{extract::State, http::StatusCode};
use serde::Deserialize;
use serde_json::Value;
use uuid::Uuid;

use crate::{
    auth::AuthUser,
    error::AppResult,
    extract::{Json, Path},
    modules::workflows,
    state::AppState,
};

#[derive(Deserialize)]
pub struct CreateBody {
    name: String,
    graph: Value,
}

#[derive(Deserialize)]
pub struct UpdateBody {
    name: Option<String>,
    graph: Value,
}

pub async fn list(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(project_id): Path<Uuid>,
) -> AppResult<Json<Vec<workflows::WorkflowSummary>>> {
    Ok(Json(workflows::list(&state.db, auth.id, project_id).await?))
}

pub async fn create(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(project_id): Path<Uuid>,
    Json(body): Json<CreateBody>,
) -> AppResult<(StatusCode, Json<workflows::Workflow>)> {
    let name = workflows::validate_name(&body.name)?;
    workflows::validate_graph(&body.graph)?;
    let workflow = workflows::create(&state.db, auth.id, project_id, &name, &body.graph).await?;
    Ok((StatusCode::CREATED, Json(workflow)))
}

pub async fn get(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((project_id, workflow_id)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<workflows::Workflow>> {
    Ok(Json(
        workflows::find(&state.db, auth.id, project_id, workflow_id).await?,
    ))
}

pub async fn update(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((project_id, workflow_id)): Path<(Uuid, Uuid)>,
    Json(body): Json<UpdateBody>,
) -> AppResult<Json<workflows::Workflow>> {
    let name = body
        .name
        .as_deref()
        .map(workflows::validate_name)
        .transpose()?;
    workflows::validate_graph(&body.graph)?;
    Ok(Json(
        workflows::update(
            &state.db,
            auth.id,
            project_id,
            workflow_id,
            name.as_deref(),
            &body.graph,
        )
        .await?,
    ))
}

pub async fn delete(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((project_id, workflow_id)): Path<(Uuid, Uuid)>,
) -> AppResult<StatusCode> {
    workflows::delete(&state.db, auth.id, project_id, workflow_id).await?;
    Ok(StatusCode::NO_CONTENT)
}
