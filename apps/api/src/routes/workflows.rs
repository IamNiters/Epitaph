use axum::{extract::State, http::StatusCode};
use serde::Deserialize;
use serde_json::Value;
use uuid::Uuid;

use crate::{
    auth::AuthUser,
    error::AppResult,
    extract::{Json, Path},
    modules::{collaborators, workflows},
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
    // Invited classmates lose it with the workflow.
    state.live.access_changed(workflow_id, None);
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
pub struct CollaboratorBody {
    role: String,
}

/// `GET /projects/{id}/workflows/{workflow_id}/collaborators` — the owner's
/// classmates with their access to the workflow (owner only).
pub async fn collaborators(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((project_id, workflow_id)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<Vec<collaborators::Person>>> {
    Ok(Json(
        collaborators::list(&state.db, auth.id, project_id, workflow_id).await?,
    ))
}

/// `PUT /projects/{id}/workflows/{workflow_id}/collaborators/{user_id}` —
/// invites a classmate as `viewer` or `editor`, or changes their role.
pub async fn set_collaborator(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((project_id, workflow_id, user_id)): Path<(Uuid, Uuid, Uuid)>,
    Json(body): Json<CollaboratorBody>,
) -> AppResult<Json<Vec<collaborators::Person>>> {
    collaborators::set(
        &state.db,
        auth.id,
        project_id,
        workflow_id,
        user_id,
        &body.role,
    )
    .await?;
    // A live guest reconnects with the new role.
    state.live.access_changed(workflow_id, Some(user_id));
    Ok(Json(
        collaborators::list(&state.db, auth.id, project_id, workflow_id).await?,
    ))
}

/// `DELETE /projects/{id}/workflows/{workflow_id}/collaborators/{user_id}` —
/// the owner removes a collaborator, or a collaborator leaves.
pub async fn remove_collaborator(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((project_id, workflow_id, user_id)): Path<(Uuid, Uuid, Uuid)>,
) -> AppResult<StatusCode> {
    collaborators::remove(&state.db, auth.id, project_id, workflow_id, user_id).await?;
    // Revoked: the guest's live view closes at once.
    state.live.access_changed(workflow_id, Some(user_id));
    Ok(StatusCode::NO_CONTENT)
}

/// `GET /workflows/shared` — workflows classmates shared with the caller.
pub async fn shared(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<Vec<collaborators::SharedWorkflow>>> {
    Ok(Json(collaborators::shared_with(&state.db, auth.id).await?))
}
