use axum::extract::State;
use serde::Serialize;
use uuid::Uuid;

use crate::{
    auth::AuthUser,
    error::AppResult,
    extract::{Json, Path},
    modules::{media, projects, supervision},
    state::AppState,
};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Workspace {
    user: supervision::Supervised,
    projects: Vec<projects::Project>,
    media: Vec<media::Media>,
}

/// `GET /api/v1/supervision/users/{id}` — a supervised student's projects and
/// media (private ones included). Teachers of the student's classes and site
/// administrators only; 404 otherwise.
pub async fn workspace(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(user_id): Path<Uuid>,
) -> AppResult<Json<Workspace>> {
    supervision::require_supervisor(&state.db, auth.id, user_id).await?;
    Ok(Json(Workspace {
        user: supervision::find_user(&state.db, user_id).await?,
        projects: projects::list(&state.db, user_id).await?,
        media: media::list_for_owner(&state.db, user_id).await?,
    }))
}
