//! Site-wide administration (users with `users.role = 'admin'`).
//!
//! Site administrators can browse every organization, class and media item,
//! regardless of class membership or gallery visibility.

use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::{AppError, AppResult};

/// SQL predicate: the user bound at `$param` is a site administrator.
pub fn is_site_admin_sql(param: u8) -> String {
    format!("EXISTS (SELECT 1 FROM users sa WHERE sa.id = ${param} AND sa.role = 'admin')")
}

pub async fn is_site_admin(db: &PgPool, user: Uuid) -> AppResult<bool> {
    Ok(
        sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM users WHERE id = $1 AND role = 'admin')")
            .bind(user)
            .fetch_one(db)
            .await?,
    )
}

/// 403 unless the caller is a site administrator.
pub async fn require_site_admin(db: &PgPool, user: Uuid) -> AppResult<()> {
    if is_site_admin(db, user).await? {
        Ok(())
    } else {
        Err(AppError::Forbidden(
            "site administrator access required".into(),
        ))
    }
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct AdminClass {
    pub id: Uuid,
    pub organization_id: Uuid,
    pub name: String,
    pub archived: bool,
    pub member_count: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminOrganization {
    pub id: Uuid,
    pub name: String,
    pub member_count: i64,
    pub classes: Vec<AdminClass>,
}

/// Every organization with its classes.
pub async fn list_organizations(db: &PgPool) -> AppResult<Vec<AdminOrganization>> {
    #[derive(FromRow)]
    struct OrgRow {
        id: Uuid,
        name: String,
        member_count: i64,
    }
    let orgs: Vec<OrgRow> = sqlx::query_as(
        "SELECT o.id, o.name,
            (SELECT COUNT(*) FROM organization_members om WHERE om.organization_id = o.id) AS member_count
         FROM organizations o ORDER BY o.name",
    )
    .fetch_all(db)
    .await?;
    let classes: Vec<AdminClass> = sqlx::query_as(
        "SELECT c.id, c.organization_id, c.name, c.archived,
            (SELECT COUNT(*) FROM class_members cm WHERE cm.class_id = c.id) AS member_count
         FROM classes c ORDER BY c.name",
    )
    .fetch_all(db)
    .await?;

    let mut out: Vec<AdminOrganization> = orgs
        .into_iter()
        .map(|o| AdminOrganization {
            id: o.id,
            name: o.name,
            member_count: o.member_count,
            classes: Vec::new(),
        })
        .collect();
    for class in classes {
        if let Some(org) = out.iter_mut().find(|o| o.id == class.organization_id) {
            org.classes.push(class);
        }
    }
    Ok(out)
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct AdminMedia {
    pub id: Uuid,
    pub project_id: Uuid,
    pub project_name: String,
    pub kind: String,
    pub source: String,
    pub original_filename: String,
    pub content_type: String,
    pub size_bytes: i64,
    pub is_public: bool,
    pub created_at: DateTime<Utc>,
    pub owner_id: Uuid,
    pub owner_name: String,
    pub owner_email: String,
}

pub struct MediaFilter {
    pub organization_id: Option<Uuid>,
    pub class_id: Option<Uuid>,
    pub kind: Option<String>,
    pub before: Option<DateTime<Utc>>,
    pub limit: i64,
}

/// All media on the platform, newest first. A class filter keeps media owned
/// by members of that class; an organization filter keeps media owned by
/// members of the organization or of any of its classes.
pub async fn list_media(db: &PgPool, f: &MediaFilter) -> AppResult<Vec<AdminMedia>> {
    Ok(sqlx::query_as(
        "SELECT m.id, m.project_id, p.name AS project_name, m.kind, m.source,
            m.original_filename, m.content_type, m.size_bytes, m.is_public, m.created_at,
            u.id AS owner_id, u.display_name AS owner_name, u.email AS owner_email
         FROM media m
         JOIN projects p ON p.id = m.project_id
         JOIN users u ON u.id = m.owner_id
         WHERE ($1::uuid IS NULL OR EXISTS (
                 SELECT 1 FROM class_members cm WHERE cm.class_id = $1 AND cm.user_id = m.owner_id))
           AND ($2::uuid IS NULL
                OR EXISTS (SELECT 1 FROM organization_members om
                           WHERE om.organization_id = $2 AND om.user_id = m.owner_id)
                OR EXISTS (SELECT 1 FROM class_members cm JOIN classes c ON c.id = cm.class_id
                           WHERE c.organization_id = $2 AND cm.user_id = m.owner_id))
           AND ($3::text IS NULL OR m.kind = $3)
           AND ($4::timestamptz IS NULL OR m.created_at < $4)
         ORDER BY m.created_at DESC
         LIMIT $5",
    )
    .bind(f.class_id)
    .bind(f.organization_id)
    .bind(f.kind.as_deref())
    .bind(f.before)
    .bind(f.limit)
    .fetch_all(db)
    .await?)
}
