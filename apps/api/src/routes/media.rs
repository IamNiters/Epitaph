use axum::{
    body::Body,
    extract::{Multipart, State},
    http::{header, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
};
use tokio_util::io::ReaderStream;
use uuid::Uuid;

use crate::{
    auth::AuthUser,
    error::{AppError, AppResult},
    extract::{Json, Path},
    modules::{media, projects},
    state::AppState,
};

/// `GET /api/v1/projects/{id}/media`
pub async fn list(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(project_id): Path<Uuid>,
) -> AppResult<Json<Vec<media::Media>>> {
    projects::ensure_owned(&state.db, auth.id, project_id).await?;
    Ok(Json(
        media::list_for_project(&state.db, auth.id, project_id).await?,
    ))
}

/// `POST /api/v1/projects/{id}/media` — multipart/form-data with one `file` field.
pub async fn upload(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(project_id): Path<Uuid>,
    mut multipart: Multipart,
) -> AppResult<(StatusCode, Json<media::Media>)> {
    projects::ensure_owned(&state.db, auth.id, project_id).await?;

    while let Some(mut field) = multipart
        .next_field()
        .await
        .map_err(|e| AppError::Validation(format!("invalid multipart body: {e}")))?
    {
        if field.name() != Some("file") {
            continue;
        }

        let content_type = field
            .content_type()
            .map(|c| c.to_ascii_lowercase())
            .unwrap_or_default();
        let kind = media::kind_for_content_type(&content_type).ok_or_else(|| {
            AppError::UnsupportedMediaType(format!(
                "unsupported file type '{content_type}'; accepted: png, jpeg, webp, gif, avif, mp4, webm, mov"
            ))
        })?;
        let filename = sanitize_filename(field.file_name().unwrap_or("upload"));

        let id = Uuid::new_v4();
        let key = id.to_string();
        let size = state
            .storage
            .write_field(&key, &mut field, state.config.max_upload_bytes)
            .await?;
        if size == 0 {
            state.storage.delete(&key).await?;
            return Err(AppError::Validation("uploaded file is empty".into()));
        }

        let record = media::insert(
            &state.db,
            media::NewMedia {
                id,
                project_id,
                owner_id: auth.id,
                kind,
                original_filename: &filename,
                content_type: &content_type,
                size_bytes: size as i64,
                storage_key: &key,
            },
        )
        .await;
        let record = match record {
            Ok(r) => r,
            Err(e) => {
                let _ = state.storage.delete(&key).await;
                return Err(e);
            }
        };
        projects::touch(&state.db, project_id).await?;
        return Ok((StatusCode::CREATED, Json(record)));
    }

    Err(AppError::Validation(
        "multipart field 'file' is required".into(),
    ))
}

/// `GET /api/v1/media/{id}`
pub async fn get(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<media::Media>> {
    Ok(Json(media::find(&state.db, auth.id, id).await?))
}

/// `GET /api/v1/media/{id}/content` — streams the stored file.
pub async fn content(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Response> {
    let record = media::find(&state.db, auth.id, id).await?;
    let file = state.storage.open(&record.storage_key).await?;
    let body = Body::from_stream(ReaderStream::new(file));

    let mut response = body.into_response();
    let headers = response.headers_mut();
    headers.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_str(&record.content_type)
            .unwrap_or(HeaderValue::from_static("application/octet-stream")),
    );
    headers.insert(
        header::CONTENT_LENGTH,
        HeaderValue::from(record.size_bytes as u64),
    );
    headers.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("private, max-age=3600"),
    );
    headers.insert(
        header::HeaderName::from_static("x-content-type-options"),
        HeaderValue::from_static("nosniff"),
    );
    if let Ok(v) = HeaderValue::from_str(&format!(
        "inline; filename=\"{}\"",
        record.original_filename
    )) {
        headers.insert(header::CONTENT_DISPOSITION, v);
    }
    Ok(response)
}

/// `DELETE /api/v1/media/{id}`
pub async fn delete(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<StatusCode> {
    let record = media::delete(&state.db, auth.id, id).await?;
    if let Err(e) = state.storage.delete(&record.storage_key).await {
        tracing::warn!(error = ?e, key = record.storage_key, "could not remove media file");
    }
    Ok(StatusCode::NO_CONTENT)
}

/// Keeps a display-safe file name: no path components, quotes or control characters.
fn sanitize_filename(raw: &str) -> String {
    let base = raw.rsplit(['/', '\\']).next().unwrap_or(raw);
    let cleaned: String = base
        .chars()
        .filter(|c| !c.is_control() && *c != '"')
        .take(200)
        .collect();
    let cleaned = cleaned.trim().to_owned();
    if cleaned.is_empty() {
        "upload".into()
    } else {
        cleaned
    }
}

#[cfg(test)]
mod tests {
    use super::sanitize_filename;

    #[test]
    fn strips_paths_and_quotes() {
        assert_eq!(sanitize_filename("../../etc/passwd"), "passwd");
        assert_eq!(sanitize_filename("C:\\a\\b\"c.png"), "bc.png");
        assert_eq!(sanitize_filename("   "), "upload");
    }
}
