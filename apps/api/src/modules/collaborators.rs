//! Workflow invitations: a workflow's owner invites classmates (users who
//! share a class with them) as `viewer` (watch live) or `editor` (edit too).
//! Access does not depend on gallery or media visibility.

use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::{AppError, AppResult};

pub const ROLES: &[&str] = &["viewer", "editor"];

/// SQL predicate: user `$param` was invited on workflow `w`; with
/// `editor_only`, as an editor.
pub fn invited_sql(param: u8, editor_only: bool) -> String {
    format!(
        "EXISTS (SELECT 1 FROM workflow_collaborators wc
                 WHERE wc.workflow_id = w.id AND wc.user_id = ${param}{})",
        if editor_only {
            " AND wc.role = 'editor'"
        } else {
            ""
        }
    )
}

/// A classmate of the owner, with their current access to the workflow
/// (`None`: not invited). Former collaborators who left the owner's classes
/// stay listed while they keep access, so the owner can remove them.
#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Person {
    pub user_id: Uuid,
    pub display_name: String,
    pub role: Option<String>,
}

/// A workflow shared with the caller.
#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct SharedWorkflow {
    pub id: Uuid,
    pub project_id: Uuid,
    pub name: String,
    pub owner_id: Uuid,
    pub owner_name: String,
    pub role: String,
    pub updated_at: DateTime<Utc>,
}

/// 404 unless `owner` owns workflow `workflow_id` of project `project_id`.
async fn ensure_owner(
    db: &PgPool,
    owner: Uuid,
    project_id: Uuid,
    workflow_id: Uuid,
) -> AppResult<()> {
    let found: Option<i32> = sqlx::query_scalar(
        "SELECT 1 FROM workflows w JOIN projects p ON p.id = w.project_id
         WHERE w.id = $1 AND p.id = $2 AND p.owner_id = $3",
    )
    .bind(workflow_id)
    .bind(project_id)
    .bind(owner)
    .fetch_optional(db)
    .await?;
    found.map(|_| ()).ok_or(AppError::NotFound)
}

pub async fn list(
    db: &PgPool,
    owner: Uuid,
    project_id: Uuid,
    workflow_id: Uuid,
) -> AppResult<Vec<Person>> {
    ensure_owner(db, owner, project_id, workflow_id).await?;
    Ok(sqlx::query_as(
        "SELECT u.id AS user_id, u.display_name, wc.role
         FROM users u
         LEFT JOIN workflow_collaborators wc ON wc.workflow_id = $2 AND wc.user_id = u.id
         WHERE u.id <> $1 AND (
             wc.user_id IS NOT NULL
             OR EXISTS (SELECT 1 FROM class_members a
                        JOIN class_members b ON b.class_id = a.class_id
                        WHERE a.user_id = $1 AND b.user_id = u.id)
         )
         ORDER BY wc.role IS NULL, lower(u.display_name), u.id",
    )
    .bind(owner)
    .bind(workflow_id)
    .fetch_all(db)
    .await?)
}

/// Invites a classmate, or changes their role.
pub async fn set(
    db: &PgPool,
    owner: Uuid,
    project_id: Uuid,
    workflow_id: Uuid,
    user_id: Uuid,
    role: &str,
) -> AppResult<()> {
    if !ROLES.contains(&role) {
        return Err(AppError::Validation("role must be viewer or editor".into()));
    }
    ensure_owner(db, owner, project_id, workflow_id).await?;
    if user_id == owner {
        return Err(AppError::Validation("you already own this workflow".into()));
    }
    let classmates: bool = sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM class_members a
                        JOIN class_members b ON b.class_id = a.class_id
                        WHERE a.user_id = $1 AND b.user_id = $2)",
    )
    .bind(owner)
    .bind(user_id)
    .fetch_one(db)
    .await?;
    if !classmates {
        // Same answer as an unknown user: no disclosure.
        return Err(AppError::NotFound);
    }
    sqlx::query(
        "INSERT INTO workflow_collaborators (workflow_id, user_id, role, invited_by)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (workflow_id, user_id) DO UPDATE SET role = EXCLUDED.role",
    )
    .bind(workflow_id)
    .bind(user_id)
    .bind(role)
    .bind(owner)
    .execute(db)
    .await?;
    Ok(())
}

/// The owner removes a collaborator, or a collaborator leaves.
pub async fn remove(
    db: &PgPool,
    caller: Uuid,
    project_id: Uuid,
    workflow_id: Uuid,
    user_id: Uuid,
) -> AppResult<()> {
    if caller != user_id {
        ensure_owner(db, caller, project_id, workflow_id).await?;
    }
    let deleted = sqlx::query(
        "DELETE FROM workflow_collaborators wc
         USING workflows w
         WHERE w.id = wc.workflow_id AND w.project_id = $1 AND wc.workflow_id = $2 AND wc.user_id = $3",
    )
    .bind(project_id)
    .bind(workflow_id)
    .bind(user_id)
    .execute(db)
    .await?
    .rows_affected();
    if deleted == 0 {
        return Err(AppError::NotFound);
    }
    Ok(())
}

pub async fn shared_with(db: &PgPool, user: Uuid) -> AppResult<Vec<SharedWorkflow>> {
    Ok(sqlx::query_as(
        "SELECT w.id, w.project_id, w.name, p.owner_id, u.display_name AS owner_name,
                wc.role, w.updated_at
         FROM workflow_collaborators wc
         JOIN workflows w ON w.id = wc.workflow_id
         JOIN projects p ON p.id = w.project_id
         JOIN users u ON u.id = p.owner_id
         WHERE wc.user_id = $1
         ORDER BY w.updated_at DESC, w.id",
    )
    .bind(user)
    .fetch_all(db)
    .await?)
}

/// The caller's invitation role on a workflow, if any.
pub async fn role_of(db: &PgPool, user: Uuid, workflow_id: Uuid) -> AppResult<Option<String>> {
    Ok(sqlx::query_scalar(
        "SELECT role FROM workflow_collaborators WHERE workflow_id = $1 AND user_id = $2",
    )
    .bind(workflow_id)
    .bind(user)
    .fetch_optional(db)
    .await?)
}
