use axum::{extract::State, http::StatusCode};
use serde::Deserialize;
use uuid::Uuid;

use crate::{
    auth::AuthUser,
    error::AppResult,
    extract::{Json, Path},
    modules::{projects, validation},
    state::AppState,
};

#[derive(Deserialize)]
pub struct CreateBody {
    name: String,
    #[serde(default)]
    description: String,
}

#[derive(Deserialize)]
pub struct UpdateBody {
    name: Option<String>,
    description: Option<String>,
}

pub async fn list(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<Vec<projects::Project>>> {
    Ok(Json(projects::list(&state.db, auth.id).await?))
}

pub async fn create(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(body): Json<CreateBody>,
) -> AppResult<(StatusCode, Json<projects::Project>)> {
    let name = validation::text("name", &body.name, 1, 120)?;
    let description = validation::text("description", &body.description, 0, 2000)?;
    let project = projects::create(&state.db, auth.id, &name, &description).await?;
    Ok((StatusCode::CREATED, Json(project)))
}

pub async fn get(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<projects::Project>> {
    Ok(Json(projects::find(&state.db, auth.id, id).await?))
}

pub async fn update(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
    Json(body): Json<UpdateBody>,
) -> AppResult<Json<projects::Project>> {
    let name = body
        .name
        .as_deref()
        .map(|v| validation::text("name", v, 1, 120))
        .transpose()?;
    let description = body
        .description
        .as_deref()
        .map(|v| validation::text("description", v, 0, 2000))
        .transpose()?;
    Ok(Json(
        projects::update(
            &state.db,
            auth.id,
            id,
            name.as_deref(),
            description.as_deref(),
        )
        .await?,
    ))
}

pub async fn delete(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<StatusCode> {
    let keys = projects::delete(&state.db, auth.id, id).await?;
    for key in keys {
        if let Err(e) = state.storage.delete(&key).await {
            tracing::warn!(error = ?e, key, "could not remove media file");
        }
    }
    Ok(StatusCode::NO_CONTENT)
}
