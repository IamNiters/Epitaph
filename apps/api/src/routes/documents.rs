use axum::{
    body::Body,
    extract::State,
    http::{header, HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
};
use futures::TryStreamExt;
use serde::Deserialize;
use uuid::Uuid;

use crate::{
    auth::AuthUser,
    error::{AppError, AppResult},
    extract::{Json, Path},
    modules::{documents, projects, validation},
    state::AppState,
};

const MAX_THUMBNAIL_BYTES: u64 = 2 * 1024 * 1024;

#[derive(Deserialize)]
pub struct CreateBody {
    name: String,
    width: i32,
    height: i32,
}

#[derive(Deserialize)]
pub struct UpdateBody {
    name: Option<String>,
    width: Option<i32>,
    height: Option<i32>,
}

fn side(field: &str, value: i32) -> AppResult<i32> {
    if (1..=documents::MAX_SIDE).contains(&value) {
        Ok(value)
    } else {
        Err(AppError::Validation(format!(
            "{field} must be between 1 and {}",
            documents::MAX_SIDE
        )))
    }
}

/// `GET /api/v1/projects/{id}/documents`
pub async fn list(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(project_id): Path<Uuid>,
) -> AppResult<Json<Vec<documents::Document>>> {
    projects::ensure_readable(&state.db, auth.id, project_id).await?;
    Ok(Json(documents::list(&state.db, project_id).await?))
}

/// `POST /api/v1/projects/{id}/documents` — empty document (content comes with PUT /content).
pub async fn create(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(project_id): Path<Uuid>,
    Json(body): Json<CreateBody>,
) -> AppResult<(StatusCode, Json<documents::Document>)> {
    projects::ensure_owned(&state.db, auth.id, project_id).await?;
    let name = validation::text("name", &body.name, 1, 120)?;
    let doc = documents::create(
        &state.db,
        auth.id,
        project_id,
        &name,
        side("width", body.width)?,
        side("height", body.height)?,
    )
    .await?;
    Ok((StatusCode::CREATED, Json(doc)))
}

pub async fn get(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<documents::Document>> {
    Ok(Json(documents::find(&state.db, auth.id, id).await?))
}

pub async fn update(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
    Json(body): Json<UpdateBody>,
) -> AppResult<Json<documents::Document>> {
    let name = body
        .name
        .as_deref()
        .map(|v| validation::text("name", v, 1, 120))
        .transpose()?;
    let width = body.width.map(|v| side("width", v)).transpose()?;
    let height = body.height.map(|v| side("height", v)).transpose()?;
    Ok(Json(
        documents::update_meta(&state.db, auth.id, id, name.as_deref(), width, height).await?,
    ))
}

pub async fn delete(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<StatusCode> {
    let keys = documents::delete(&state.db, auth.id, id).await?;
    state.storage.delete_many(keys).await;
    Ok(StatusCode::NO_CONTENT)
}

fn content_type(headers: &HeaderMap) -> String {
    headers
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .map(|v| {
            v.split(';')
                .next()
                .unwrap_or("")
                .trim()
                .to_ascii_lowercase()
        })
        .unwrap_or_default()
}

/// Writes the request body to a new storage object; returns (key, size).
async fn store_body(state: &AppState, body: Body, max: u64) -> AppResult<(String, u64)> {
    let key = Uuid::new_v4().to_string();
    let size = state
        .storage
        .put_stream(
            &key,
            Box::pin(body.into_data_stream().map_err(|e| e.to_string())),
            max,
        )
        .await?;
    if size == 0 {
        state.storage.delete_many([key]).await;
        return Err(AppError::Validation("request body is empty".into()));
    }
    Ok((key, size))
}

/// `PUT /api/v1/documents/{id}/content` — `application/json` body (the editor's document format).
pub async fn put_content(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
    headers: HeaderMap,
    body: Body,
) -> AppResult<Json<documents::Document>> {
    if content_type(&headers) != "application/json" {
        return Err(AppError::UnsupportedMediaType(
            "document content must be application/json".into(),
        ));
    }
    documents::find(&state.db, auth.id, id).await?;
    let (key, size) = store_body(&state, body, state.config.max_upload_bytes as u64).await?;
    let slot = documents::Slot::Content { size: size as i64 };
    match documents::replace_blob(&state.db, auth.id, id, slot, &key).await {
        Ok(old) => state.storage.delete_many(old).await,
        Err(e) => {
            state.storage.delete_many([key]).await;
            return Err(e);
        }
    }
    Ok(Json(documents::find(&state.db, auth.id, id).await?))
}

/// `PUT /api/v1/documents/{id}/thumbnail` — PNG, 2 MB max.
pub async fn put_thumbnail(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
    headers: HeaderMap,
    body: Body,
) -> AppResult<StatusCode> {
    if content_type(&headers) != "image/png" {
        return Err(AppError::UnsupportedMediaType(
            "thumbnail must be image/png".into(),
        ));
    }
    documents::find(&state.db, auth.id, id).await?;
    let (key, _) = store_body(&state, body, MAX_THUMBNAIL_BYTES).await?;
    match documents::replace_blob(&state.db, auth.id, id, documents::Slot::Thumbnail, &key).await {
        Ok(old) => state.storage.delete_many(old).await,
        Err(e) => {
            state.storage.delete_many([key]).await;
            return Err(e);
        }
    }
    Ok(StatusCode::NO_CONTENT)
}

async fn stream(
    state: &AppState,
    key: Option<String>,
    content_type: &'static str,
) -> AppResult<Response> {
    let key = key.ok_or(AppError::NotFound)?;
    let data = state.storage.get_stream(&key).await?;
    let mut response = Body::from_stream(data).into_response();
    let h = response.headers_mut();
    h.insert(header::CONTENT_TYPE, HeaderValue::from_static(content_type));
    h.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("private, no-cache"),
    );
    h.insert(
        header::HeaderName::from_static("x-content-type-options"),
        HeaderValue::from_static("nosniff"),
    );
    Ok(response)
}

/// `GET /api/v1/documents/{id}/content`
pub async fn get_content(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Response> {
    let keys = documents::keys(&state.db, auth.id, id).await?;
    stream(&state, keys.content_key, "application/json").await
}

/// `GET /api/v1/documents/{id}/thumbnail` — also readable by a teacher
/// reviewing the project.
pub async fn get_thumbnail(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Response> {
    let keys = documents::keys_readable(&state.db, auth.id, id).await?;
    stream(&state, keys.thumbnail_key, "image/png").await
}
