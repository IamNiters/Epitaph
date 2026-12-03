use axum::extract::{Query, State};
use chrono::{DateTime, Utc};
use serde::Deserialize;
use uuid::Uuid;

use crate::{
    auth::AuthUser,
    error::{AppError, AppResult},
    extract::Json,
    modules::admin,
    state::AppState,
};

/// `GET /api/v1/admin/organizations` — every organization and its classes.
pub async fn organizations(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<Vec<admin::AdminOrganization>>> {
    admin::require_site_admin(&state.db, auth.id).await?;
    Ok(Json(admin::list_organizations(&state.db).await?))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaQuery {
    organization_id: Option<Uuid>,
    class_id: Option<Uuid>,
    kind: Option<String>,
    before: Option<DateTime<Utc>>,
    limit: Option<i64>,
}

/// `GET /api/v1/admin/media` — all media, filterable by organization, class
/// and kind, paginated with `before` (the `createdAt` of the last item).
pub async fn media(
    State(state): State<AppState>,
    auth: AuthUser,
    Query(q): Query<MediaQuery>,
) -> AppResult<Json<Vec<admin::AdminMedia>>> {
    admin::require_site_admin(&state.db, auth.id).await?;
    if let Some(kind) = q.kind.as_deref() {
        if kind != "image" && kind != "video" {
            return Err(AppError::Validation(
                "kind must be 'image' or 'video'".into(),
            ));
        }
    }
    let filter = admin::MediaFilter {
        organization_id: q.organization_id,
        class_id: q.class_id,
        kind: q.kind,
        before: q.before,
        limit: q.limit.unwrap_or(60).clamp(1, 200),
    };
    Ok(Json(admin::list_media(&state.db, &filter).await?))
}
