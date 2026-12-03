//! Supervision: site administrators and the teachers of a student's classes
//! can open that student's workspace (projects, workflows, media, galleries),
//! whatever the gallery visibility, and join their workflows live.

use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use super::admin::is_site_admin_sql;
use crate::error::{AppError, AppResult};

/// SQL predicate: the user bound at `$viewer` supervises the user identified
/// by the SQL expression `owner` — site administrator, teacher of a class the
/// owner studies in, or owner/admin of that class's organization.
pub fn supervises_sql(viewer: u8, owner: &str) -> String {
    format!(
        "({admin} OR EXISTS (
            SELECT 1 FROM class_members st
            JOIN classes sc ON sc.id = st.class_id
            WHERE st.user_id = {owner} AND st.role = 'student' AND (
                EXISTS (SELECT 1 FROM class_members tc
                        WHERE tc.class_id = sc.id AND tc.user_id = ${viewer} AND tc.role = 'teacher')
                OR EXISTS (SELECT 1 FROM organization_members so
                           WHERE so.organization_id = sc.organization_id AND so.user_id = ${viewer}
                             AND so.role IN ('owner', 'admin')))))",
        admin = is_site_admin_sql(viewer)
    )
}

pub async fn supervises(db: &PgPool, viewer: Uuid, owner: Uuid) -> AppResult<bool> {
    if viewer == owner {
        return Ok(false);
    }
    Ok(
        sqlx::query_scalar(&format!("SELECT {}", supervises_sql(1, "$2")))
            .bind(viewer)
            .bind(owner)
            .fetch_one(db)
            .await?,
    )
}

/// 404 (no disclosure) unless `viewer` supervises `owner`.
pub async fn require_supervisor(db: &PgPool, viewer: Uuid, owner: Uuid) -> AppResult<()> {
    if supervises(db, viewer, owner).await? {
        Ok(())
    } else {
        Err(AppError::NotFound)
    }
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Supervised {
    pub id: Uuid,
    pub display_name: String,
    pub gallery_public: bool,
}

pub async fn find_user(db: &PgPool, id: Uuid) -> AppResult<Supervised> {
    sqlx::query_as("SELECT id, display_name, gallery_public FROM users WHERE id = $1")
        .bind(id)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::NotFound)
}
