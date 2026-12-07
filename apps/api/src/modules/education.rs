//! Education spaces: organizations → classes → assignments → submissions.
//!
//! Permission model
//! - Organization roles: `owner`, `admin` (manage members, classes), `teacher`
//!   (create classes), `student`.
//! - Class roles: `teacher`, `student`. Organization owners/admins act as
//!   teachers of every class in their organization.
//! - Teachers can read (never modify) projects submitted to their classes.

use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::{
    auth::token,
    error::{conflict_on_unique, AppError, AppResult},
};

pub const ORG_ROLES: &[&str] = &["owner", "admin", "teacher", "student"];
pub const CLASS_ROLES: &[&str] = &["teacher", "student"];

// --- Organizations ---------------------------------------------------------

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Organization {
    pub id: Uuid,
    pub name: String,
    pub my_role: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub join_code: Option<String>,
    pub member_count: i64,
    pub class_count: i64,
    pub video_generation_blocked: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Member {
    pub user_id: Uuid,
    pub email: String,
    pub display_name: String,
    pub role: String,
    pub joined_at: DateTime<Utc>,
}

const ORG_SELECT: &str = "SELECT o.id, o.name, om.role AS my_role,
        CASE WHEN om.role IN ('owner', 'admin') THEN o.join_code END AS join_code,
        (SELECT COUNT(*) FROM organization_members x WHERE x.organization_id = o.id) AS member_count,
        (SELECT COUNT(*) FROM classes c WHERE c.organization_id = o.id) AS class_count,
        o.video_generation_blocked, o.created_at
    FROM organizations o
    JOIN organization_members om ON om.organization_id = o.id";

pub async fn create_org(
    db: &PgPool,
    user: Uuid,
    name: &str,
    code: Option<&str>,
) -> AppResult<Organization> {
    let id = Uuid::new_v4();
    let mut tx = db.begin().await?;
    let code = code.map(str::to_owned).unwrap_or_else(token::join_code);
    sqlx::query(
        "INSERT INTO organizations (id, name, created_by, join_code) VALUES ($1, $2, $3, $4)",
    )
    .bind(id)
    .bind(name)
    .bind(user)
    .bind(code)
    .execute(&mut *tx)
    .await
    .map_err(join_code_conflict)?;
    sqlx::query(
        "INSERT INTO organization_members (organization_id, user_id, role) VALUES ($1, $2, 'owner')",
    )
    .bind(id)
    .bind(user)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    find_org(db, user, id).await
}

pub async fn list_orgs(db: &PgPool, user: Uuid) -> AppResult<Vec<Organization>> {
    Ok(sqlx::query_as(&format!(
        "{ORG_SELECT} WHERE om.user_id = $1 ORDER BY o.name"
    ))
    .bind(user)
    .fetch_all(db)
    .await?)
}

/// 404 unless the user is a member.
pub async fn find_org(db: &PgPool, user: Uuid, id: Uuid) -> AppResult<Organization> {
    sqlx::query_as(&format!("{ORG_SELECT} WHERE o.id = $1 AND om.user_id = $2"))
        .bind(id)
        .bind(user)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::NotFound)
}

pub async fn update_org(
    db: &PgPool,
    id: Uuid,
    name: Option<&str>,
    code: Option<Option<&str>>,
    video_generation_blocked: Option<bool>,
) -> AppResult<()> {
    sqlx::query(
        "UPDATE organizations SET name = COALESCE($2, name),
        join_code = CASE WHEN $3 THEN $4 ELSE join_code END,
        video_generation_blocked = COALESCE($5, video_generation_blocked), updated_at = now()
        WHERE id = $1",
    )
    .bind(id)
    .bind(name)
    .bind(code.is_some())
    .bind(code.flatten())
    .bind(video_generation_blocked)
    .execute(db)
    .await
    .map_err(join_code_conflict)?;
    Ok(())
}

pub async fn delete_org(db: &PgPool, id: Uuid) -> AppResult<()> {
    sqlx::query("DELETE FROM organizations WHERE id = $1")
        .bind(id)
        .execute(db)
        .await?;
    Ok(())
}

pub async fn org_role(db: &PgPool, org: Uuid, user: Uuid) -> AppResult<Option<String>> {
    Ok(sqlx::query_scalar(
        "SELECT role FROM organization_members WHERE organization_id = $1 AND user_id = $2",
    )
    .bind(org)
    .bind(user)
    .fetch_optional(db)
    .await?)
}

/// Returns the caller's role if it is one of `allowed`; 404 for non-members
/// (no disclosure), 403 for members without the right role.
pub async fn require_org_role(
    db: &PgPool,
    org: Uuid,
    user: Uuid,
    allowed: &[&str],
) -> AppResult<String> {
    match org_role(db, org, user).await? {
        None => Err(AppError::NotFound),
        Some(role) if allowed.contains(&role.as_str()) => Ok(role),
        Some(_) => Err(AppError::Forbidden(
            "your role in this organization does not allow this action".into(),
        )),
    }
}

pub async fn list_org_members(db: &PgPool, org: Uuid) -> AppResult<Vec<Member>> {
    Ok(sqlx::query_as(
        "SELECT u.id AS user_id, u.email, u.display_name, om.role, om.joined_at
         FROM organization_members om JOIN users u ON u.id = om.user_id
         WHERE om.organization_id = $1
         ORDER BY CASE om.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'teacher' THEN 2 ELSE 3 END,
                  u.display_name",
    )
    .bind(org)
    .fetch_all(db)
    .await?)
}

pub async fn add_org_member(db: &PgPool, org: Uuid, user: Uuid, role: &str) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO organization_members (organization_id, user_id, role) VALUES ($1, $2, $3)",
    )
    .bind(org)
    .bind(user)
    .bind(role)
    .execute(db)
    .await
    .map_err(|e| conflict_on_unique(e, "this user is already a member"))?;
    Ok(())
}

pub async fn set_org_member_role(db: &PgPool, org: Uuid, user: Uuid, role: &str) -> AppResult<()> {
    let mut tx = db.begin().await?;
    let updated = sqlx::query(
        "UPDATE organization_members SET role = $3 WHERE organization_id = $1 AND user_id = $2",
    )
    .bind(org)
    .bind(user)
    .bind(role)
    .execute(&mut *tx)
    .await?;
    if updated.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    ensure_an_owner_remains(&mut tx, org).await?;
    tx.commit().await?;
    Ok(())
}

pub async fn remove_org_member(db: &PgPool, org: Uuid, user: Uuid) -> AppResult<()> {
    let mut tx = db.begin().await?;
    let removed =
        sqlx::query("DELETE FROM organization_members WHERE organization_id = $1 AND user_id = $2")
            .bind(org)
            .bind(user)
            .execute(&mut *tx)
            .await?;
    if removed.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    ensure_an_owner_remains(&mut tx, org).await?;
    // Leaving the organization also removes the user from its classes.
    sqlx::query(
        "DELETE FROM class_members WHERE user_id = $2
         AND class_id IN (SELECT id FROM classes WHERE organization_id = $1)",
    )
    .bind(org)
    .bind(user)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(())
}

async fn ensure_an_owner_remains(
    tx: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    org: Uuid,
) -> AppResult<()> {
    let owners: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM organization_members WHERE organization_id = $1 AND role = 'owner'",
    )
    .bind(org)
    .fetch_one(&mut **tx)
    .await?;
    if owners == 0 {
        return Err(AppError::Conflict(
            "an organization must keep at least one owner".into(),
        ));
    }
    Ok(())
}

// --- Classes ---------------------------------------------------------------

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Class {
    pub id: Uuid,
    pub organization_id: Uuid,
    pub organization_name: String,
    pub name: String,
    pub description: String,
    /// Only returned to teachers.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub join_code: Option<String>,
    pub my_role: String,
    pub student_count: i64,
    pub archived: bool,
    pub video_generation_blocked: bool,
    pub created_at: DateTime<Utc>,
}

/// Effective class role: class membership, or `teacher` for org owners/admins.
pub(crate) const EFFECTIVE_ROLE: &str =
    "CASE WHEN om.role IN ('owner', 'admin') THEN 'teacher' ELSE cm.role END";

fn class_select(user_param: u8) -> String {
    format!(
        "SELECT c.id, c.organization_id, o.name AS organization_name, c.name, c.description,
            CASE WHEN {EFFECTIVE_ROLE} = 'teacher' THEN c.join_code END AS join_code,
            {EFFECTIVE_ROLE} AS my_role,
            (SELECT COUNT(*) FROM class_members s WHERE s.class_id = c.id AND s.role = 'student') AS student_count,
            c.archived, c.video_generation_blocked, c.created_at
        FROM classes c
        JOIN organizations o ON o.id = c.organization_id
        LEFT JOIN class_members cm ON cm.class_id = c.id AND cm.user_id = ${user_param}
        LEFT JOIN organization_members om ON om.organization_id = c.organization_id AND om.user_id = ${user_param}"
    )
}

pub async fn create_class(
    db: &PgPool,
    org: Uuid,
    user: Uuid,
    name: &str,
    description: &str,
    code: Option<&str>,
) -> AppResult<Class> {
    let id = Uuid::new_v4();
    let mut tx = db.begin().await?;
    sqlx::query(
        "INSERT INTO classes (id, organization_id, name, description, join_code, created_by)
         VALUES ($1, $2, $3, $4, $5, $6)",
    )
    .bind(id)
    .bind(org)
    .bind(name)
    .bind(description)
    .bind(code.map(str::to_owned).unwrap_or_else(token::join_code))
    .bind(user)
    .execute(&mut *tx)
    .await
    .map_err(join_code_conflict)?;
    sqlx::query("INSERT INTO class_members (class_id, user_id, role) VALUES ($1, $2, 'teacher')")
        .bind(id)
        .bind(user)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    find_class(db, user, id).await
}

/// Classes the user belongs to (directly or as org owner/admin).
pub async fn list_classes(db: &PgPool, user: Uuid, org: Option<Uuid>) -> AppResult<Vec<Class>> {
    Ok(sqlx::query_as(&format!(
        "{} WHERE {EFFECTIVE_ROLE} IS NOT NULL AND ($2::uuid IS NULL OR c.organization_id = $2)
         ORDER BY c.archived, c.name",
        class_select(1)
    ))
    .bind(user)
    .bind(org)
    .fetch_all(db)
    .await?)
}

/// 404 unless the user has a role in the class.
pub async fn find_class(db: &PgPool, user: Uuid, id: Uuid) -> AppResult<Class> {
    sqlx::query_as(&format!(
        "{} WHERE c.id = $2 AND {EFFECTIVE_ROLE} IS NOT NULL",
        class_select(1)
    ))
    .bind(user)
    .bind(id)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}

pub async fn class_role(db: &PgPool, class: Uuid, user: Uuid) -> AppResult<Option<String>> {
    Ok(sqlx::query_scalar(&format!(
        "SELECT {EFFECTIVE_ROLE} FROM classes c
         LEFT JOIN class_members cm ON cm.class_id = c.id AND cm.user_id = $2
         LEFT JOIN organization_members om ON om.organization_id = c.organization_id AND om.user_id = $2
         WHERE c.id = $1"
    ))
    .bind(class)
    .bind(user)
    .fetch_optional(db)
    .await?
    .flatten())
}

/// 404 for non-members, 403 for students.
pub async fn require_class_teacher(db: &PgPool, class: Uuid, user: Uuid) -> AppResult<()> {
    match class_role(db, class, user).await?.as_deref() {
        None => Err(AppError::NotFound),
        Some("teacher") => Ok(()),
        Some(_) => Err(AppError::Forbidden(
            "only teachers of this class can do this".into(),
        )),
    }
}

/// The user is enrolled in the class and is effectively a student there
/// (organization owners/admins count as teachers).
pub async fn is_class_student(db: &PgPool, class: Uuid, user: Uuid) -> AppResult<bool> {
    Ok(sqlx::query_scalar(&format!(
        "SELECT EXISTS (
            SELECT 1 FROM class_members cm
            JOIN classes c ON c.id = cm.class_id
            LEFT JOIN organization_members om ON om.organization_id = c.organization_id AND om.user_id = cm.user_id
            WHERE cm.class_id = $1 AND cm.user_id = $2 AND {EFFECTIVE_ROLE} = 'student'
        )"
    ))
    .bind(class)
    .bind(user)
    .fetch_one(db)
    .await?)
}

pub async fn require_class_exists(db: &PgPool, class: Uuid) -> AppResult<()> {
    let found: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM classes WHERE id = $1)")
        .bind(class)
        .fetch_one(db)
        .await?;
    found.then_some(()).ok_or(AppError::NotFound)
}

pub async fn require_class_member(db: &PgPool, class: Uuid, user: Uuid) -> AppResult<String> {
    class_role(db, class, user).await?.ok_or(AppError::NotFound)
}

/// An Aula restriction follows the student across their GraphLabs projects.
pub async fn video_generation_blocked(db: &PgPool, user: Uuid) -> AppResult<bool> {
    Ok(sqlx::query_scalar(&format!(
        "SELECT EXISTS (
            SELECT 1 FROM organization_members om
            JOIN organizations o ON o.id = om.organization_id
            WHERE om.user_id = $1 AND om.role = 'student' AND o.video_generation_blocked
        ) OR EXISTS (
            SELECT 1 FROM class_members cm
            JOIN classes c ON c.id = cm.class_id
            LEFT JOIN organization_members om ON om.organization_id = c.organization_id AND om.user_id = $1
            WHERE cm.user_id = $1 AND {EFFECTIVE_ROLE} = 'student' AND c.video_generation_blocked
        )"
    ))
    .bind(user)
    .fetch_one(db)
    .await?)
}

pub async fn update_class(
    db: &PgPool,
    id: Uuid,
    name: Option<&str>,
    description: Option<&str>,
    archived: Option<bool>,
    code: Option<&str>,
    video_generation_blocked: Option<bool>,
) -> AppResult<()> {
    sqlx::query(
        "UPDATE classes SET name = COALESCE($2, name), description = COALESCE($3, description),
            archived = COALESCE($4, archived), join_code = COALESCE($5, join_code),
            video_generation_blocked = COALESCE($6, video_generation_blocked), updated_at = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(name)
    .bind(description)
    .bind(archived)
    .bind(code)
    .bind(video_generation_blocked)
    .execute(db)
    .await
    .map_err(join_code_conflict)?;
    Ok(())
}

pub async fn regenerate_join_code(db: &PgPool, id: Uuid) -> AppResult<()> {
    sqlx::query("UPDATE classes SET join_code = $2, updated_at = now() WHERE id = $1")
        .bind(id)
        .bind(token::join_code())
        .execute(db)
        .await
        .map_err(join_code_conflict)?;
    Ok(())
}

pub async fn delete_class(db: &PgPool, id: Uuid) -> AppResult<()> {
    sqlx::query("DELETE FROM classes WHERE id = $1")
        .bind(id)
        .execute(db)
        .await?;
    Ok(())
}

/// Joins a class as a student with its code; also adds the user to the
/// organization as a student when they are not already a member.
pub async fn join_class_by_code(
    db: &mut sqlx::PgConnection,
    user: Uuid,
    code: &str,
) -> AppResult<Uuid> {
    let class: Option<(Uuid, Uuid)> = sqlx::query_as(
        "SELECT id, organization_id FROM classes WHERE join_code = $1 AND NOT archived FOR SHARE",
    )
    .bind(code)
    .fetch_optional(&mut *db)
    .await?;
    let (class_id, org_id) = class.ok_or_else(invalid_join_code)?;
    join_org_as_student(db, org_id, user).await?;
    lock_org_membership(db, org_id, user).await?;
    sqlx::query(
        "INSERT INTO class_members (class_id, user_id, role) VALUES ($1, $2, 'student')
         ON CONFLICT DO NOTHING",
    )
    .bind(class_id)
    .bind(user)
    .execute(&mut *db)
    .await?;
    Ok(class_id)
}

pub async fn join_org_by_code(
    db: &mut sqlx::PgConnection,
    user: Uuid,
    code: &str,
) -> AppResult<Uuid> {
    let org = sqlx::query_scalar("SELECT id FROM organizations WHERE join_code = $1 FOR SHARE")
        .bind(code)
        .fetch_optional(&mut *db)
        .await?
        .ok_or_else(invalid_join_code)?;
    join_org_as_student(db, org, user).await?;
    Ok(org)
}

async fn join_org_as_student(db: &mut sqlx::PgConnection, org: Uuid, user: Uuid) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO organization_members (organization_id, user_id, role) VALUES ($1, $2, 'student')
         ON CONFLICT DO NOTHING",
    )
    .bind(org)
    .bind(user)
    .execute(db)
    .await?;
    Ok(())
}

async fn lock_org_membership(
    db: &mut sqlx::PgConnection,
    org: Uuid,
    user: Uuid,
) -> AppResult<String> {
    sqlx::query_scalar(
        "SELECT role FROM organization_members WHERE organization_id = $1 AND user_id = $2 FOR SHARE",
    )
    .bind(org)
    .bind(user)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::Validation("L’élève doit d’abord rejoindre l’établissement.".into()))
}

fn join_code_conflict(error: sqlx::Error) -> AppError {
    conflict_on_unique(error, "Ce code d’inscription est déjà utilisé.")
}

fn invalid_join_code() -> AppError {
    AppError::Validation("Ce code d’inscription est invalide ou n’est plus actif.".into())
}

pub fn normalize_join_code(value: &str) -> AppResult<String> {
    let value = value.trim();
    if !(8..=32).contains(&value.len())
        || !value
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
        || !value.bytes().any(|byte| byte.is_ascii_alphanumeric())
    {
        return Err(AppError::Validation(
            "Le code doit contenir de 8 à 32 caractères : lettres, chiffres et tirets.".into(),
        ));
    }
    Ok(value.to_ascii_uppercase())
}

pub async fn list_class_members(db: &PgPool, class: Uuid) -> AppResult<Vec<Member>> {
    Ok(sqlx::query_as(
        "SELECT u.id AS user_id, u.email, u.display_name, cm.role, cm.joined_at
         FROM class_members cm JOIN users u ON u.id = cm.user_id
         WHERE cm.class_id = $1
         ORDER BY cm.role DESC, u.display_name",
    )
    .bind(class)
    .fetch_all(db)
    .await?)
}

/// Adds a user (who must belong to the class's organization) to a class.
pub async fn add_class_member(
    db: &PgPool,
    class: Uuid,
    user: Uuid,
    role: &str,
    replace_role: bool,
) -> AppResult<()> {
    let mut tx = db.begin().await?;
    let org: Uuid = sqlx::query_scalar(
        "SELECT organization_id FROM classes WHERE id = $1 AND NOT archived FOR SHARE",
    )
    .bind(class)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| AppError::Validation("Cette classe est introuvable ou archivée.".into()))?;
    let org_role = lock_org_membership(&mut tx, org, user).await?;
    if !replace_role && org_role != "student" {
        return Err(AppError::Validation(
            "Seuls les élèves de l’établissement peuvent être affectés à une classe.".into(),
        ));
    }
    sqlx::query(
        "INSERT INTO class_members (class_id, user_id, role) VALUES ($1, $2, $3)
         ON CONFLICT (class_id, user_id) DO UPDATE SET role = EXCLUDED.role WHERE $4",
    )
    .bind(class)
    .bind(user)
    .bind(role)
    .bind(replace_role)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(())
}

pub async fn remove_class_member(db: &PgPool, class: Uuid, user: Uuid) -> AppResult<()> {
    let removed = sqlx::query("DELETE FROM class_members WHERE class_id = $1 AND user_id = $2")
        .bind(class)
        .bind(user)
        .execute(db)
        .await?;
    if removed.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    Ok(())
}

// --- Assignments -----------------------------------------------------------

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Assignment {
    pub id: Uuid,
    pub class_id: Uuid,
    pub title: String,
    pub instructions: String,
    pub due_at: Option<DateTime<Utc>>,
    pub submission_count: i64,
    /// Set for students: when they submitted, if they did.
    pub my_submitted_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

fn assignment_select(user_param: u8) -> String {
    format!(
        "SELECT a.id, a.class_id, a.title, a.instructions, a.due_at,
            (SELECT COUNT(*) FROM submissions s WHERE s.assignment_id = a.id) AS submission_count,
            (SELECT s.submitted_at FROM submissions s
                WHERE s.assignment_id = a.id AND s.student_id = ${user_param}) AS my_submitted_at,
            a.created_at, a.updated_at
        FROM assignments a"
    )
}

pub async fn create_assignment(
    db: &PgPool,
    class: Uuid,
    user: Uuid,
    title: &str,
    instructions: &str,
    due_at: Option<DateTime<Utc>>,
) -> AppResult<Assignment> {
    let id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO assignments (id, class_id, title, instructions, due_at, created_by)
         VALUES ($1, $2, $3, $4, $5, $6)",
    )
    .bind(id)
    .bind(class)
    .bind(title)
    .bind(instructions)
    .bind(due_at)
    .bind(user)
    .execute(db)
    .await?;
    find_assignment(db, user, id).await
}

pub async fn list_assignments(db: &PgPool, user: Uuid, class: Uuid) -> AppResult<Vec<Assignment>> {
    Ok(sqlx::query_as(&format!(
        "{} WHERE a.class_id = $2 ORDER BY a.due_at NULLS LAST, a.created_at",
        assignment_select(1)
    ))
    .bind(user)
    .bind(class)
    .fetch_all(db)
    .await?)
}

/// Does not check access; callers check the class role.
pub async fn find_assignment(db: &PgPool, user: Uuid, id: Uuid) -> AppResult<Assignment> {
    sqlx::query_as(&format!("{} WHERE a.id = $2", assignment_select(1)))
        .bind(user)
        .bind(id)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::NotFound)
}

pub async fn update_assignment(
    db: &PgPool,
    id: Uuid,
    title: Option<&str>,
    instructions: Option<&str>,
    due_at: Option<Option<DateTime<Utc>>>,
) -> AppResult<()> {
    sqlx::query(
        "UPDATE assignments SET title = COALESCE($2, title),
            instructions = COALESCE($3, instructions),
            due_at = CASE WHEN $4 THEN $5 ELSE due_at END,
            updated_at = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(title)
    .bind(instructions)
    .bind(due_at.is_some())
    .bind(due_at.flatten())
    .execute(db)
    .await?;
    Ok(())
}

pub async fn delete_assignment(db: &PgPool, id: Uuid) -> AppResult<()> {
    sqlx::query("DELETE FROM assignments WHERE id = $1")
        .bind(id)
        .execute(db)
        .await?;
    Ok(())
}

// --- Submissions -----------------------------------------------------------

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Submission {
    pub id: Uuid,
    pub assignment_id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub project_id: Uuid,
    pub project_name: String,
    pub note: String,
    pub feedback: Option<String>,
    pub grade: Option<String>,
    pub submitted_at: DateTime<Utc>,
    pub reviewed_at: Option<DateTime<Utc>>,
}

const SUBMISSION_SELECT: &str = "SELECT s.id, s.assignment_id, s.student_id, u.display_name AS student_name,
        s.project_id, p.name AS project_name, s.note, s.feedback, s.grade, s.submitted_at, s.reviewed_at
    FROM submissions s
    JOIN users u ON u.id = s.student_id
    JOIN projects p ON p.id = s.project_id";

/// Creates or replaces the student's submission (resubmitting clears the review).
pub async fn submit(
    db: &PgPool,
    assignment: Uuid,
    student: Uuid,
    project: Uuid,
    note: &str,
) -> AppResult<Submission> {
    let id: Uuid = sqlx::query_scalar(
        "INSERT INTO submissions (id, assignment_id, student_id, project_id, note)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (assignment_id, student_id) DO UPDATE SET
            project_id = EXCLUDED.project_id, note = EXCLUDED.note, submitted_at = now(),
            feedback = NULL, grade = NULL, reviewed_at = NULL
         RETURNING id",
    )
    .bind(Uuid::new_v4())
    .bind(assignment)
    .bind(student)
    .bind(project)
    .bind(note)
    .fetch_one(db)
    .await?;
    find_submission(db, id).await
}

pub async fn list_submissions(
    db: &PgPool,
    assignment: Uuid,
    only_student: Option<Uuid>,
) -> AppResult<Vec<Submission>> {
    Ok(sqlx::query_as(&format!(
        "{SUBMISSION_SELECT} WHERE s.assignment_id = $1 AND ($2::uuid IS NULL OR s.student_id = $2)
         ORDER BY s.submitted_at"
    ))
    .bind(assignment)
    .bind(only_student)
    .fetch_all(db)
    .await?)
}

pub async fn find_submission(db: &PgPool, id: Uuid) -> AppResult<Submission> {
    sqlx::query_as(&format!("{SUBMISSION_SELECT} WHERE s.id = $1"))
        .bind(id)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::NotFound)
}

/// (submission, class id) — used for access checks.
pub async fn submission_class(db: &PgPool, id: Uuid) -> AppResult<(Uuid, Uuid)> {
    sqlx::query_as(
        "SELECT s.student_id, a.class_id FROM submissions s
         JOIN assignments a ON a.id = s.assignment_id WHERE s.id = $1",
    )
    .bind(id)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}

pub async fn review(
    db: &PgPool,
    id: Uuid,
    feedback: Option<&str>,
    grade: Option<&str>,
) -> AppResult<Submission> {
    sqlx::query(
        "UPDATE submissions SET feedback = $2, grade = $3, reviewed_at = now() WHERE id = $1",
    )
    .bind(id)
    .bind(feedback)
    .bind(grade)
    .execute(db)
    .await?;
    find_submission(db, id).await
}

pub async fn withdraw(db: &PgPool, assignment: Uuid, student: Uuid) -> AppResult<()> {
    let removed =
        sqlx::query("DELETE FROM submissions WHERE assignment_id = $1 AND student_id = $2")
            .bind(assignment)
            .bind(student)
            .execute(db)
            .await?;
    if removed.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    Ok(())
}
