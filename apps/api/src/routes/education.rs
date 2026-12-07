use axum::{
    extract::{Query, State},
    http::StatusCode,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Deserializer};
use uuid::Uuid;

use crate::{
    auth::AuthUser,
    error::{AppError, AppResult},
    extract::{Json, Path},
    modules::{
        education::{self as edu, Assignment, Class, Member, Organization, Submission},
        projects, users, validation,
    },
    rate_limit::ClientIp,
    state::AppState,
};

const MANAGERS: &[&str] = &["owner", "admin"];
const CLASS_CREATORS: &[&str] = &["owner", "admin", "teacher"];

// --- Organizations ---------------------------------------------------------

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateOrgBody {
    name: String,
    join_code: Option<String>,
}

pub async fn create_org(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(body): Json<CreateOrgBody>,
) -> AppResult<(StatusCode, Json<Organization>)> {
    let name = validation::text("name", &body.name, 2, 120)?;
    let code = body
        .join_code
        .as_deref()
        .map(edu::normalize_join_code)
        .transpose()?;
    Ok((
        StatusCode::CREATED,
        Json(edu::create_org(&state.db, auth.id, &name, code.as_deref()).await?),
    ))
}

pub async fn list_orgs(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<Vec<Organization>>> {
    Ok(Json(edu::list_orgs(&state.db, auth.id).await?))
}

pub async fn get_org(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<Organization>> {
    Ok(Json(edu::find_org(&state.db, auth.id, id).await?))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateOrgBody {
    name: Option<String>,
    #[serde(default, deserialize_with = "nullable")]
    join_code: Option<Option<String>>,
    video_generation_blocked: Option<bool>,
}

pub async fn update_org(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
    Json(body): Json<UpdateOrgBody>,
) -> AppResult<Json<Organization>> {
    let allowed = if body.video_generation_blocked.is_some()
        && body.name.is_none()
        && body.join_code.is_none()
    {
        &["owner", "admin", "teacher"][..]
    } else {
        MANAGERS
    };
    edu::require_org_role(&state.db, id, auth.id, allowed).await?;
    let name = body
        .name
        .as_deref()
        .map(|name| validation::text("name", name, 2, 120))
        .transpose()?;
    let code = body
        .join_code
        .as_ref()
        .map(|code| code.as_deref().map(edu::normalize_join_code).transpose())
        .transpose()?;
    edu::update_org(
        &state.db,
        id,
        name.as_deref(),
        code.as_ref().map(|code| code.as_deref()),
        body.video_generation_blocked,
    )
    .await?;
    Ok(Json(edu::find_org(&state.db, auth.id, id).await?))
}

pub async fn delete_org(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<StatusCode> {
    edu::require_org_role(&state.db, id, auth.id, &["owner"]).await?;
    edu::delete_org(&state.db, id).await?;
    Ok(StatusCode::NO_CONTENT)
}

/// Members list: managers and teachers only (students don't see the roster).
pub async fn list_org_members(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<Vec<Member>>> {
    edu::require_org_role(&state.db, id, auth.id, CLASS_CREATORS).await?;
    Ok(Json(edu::list_org_members(&state.db, id).await?))
}

#[derive(Deserialize)]
pub struct AddMemberBody {
    email: String,
    role: String,
}

pub async fn add_org_member(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
    Json(body): Json<AddMemberBody>,
) -> AppResult<(StatusCode, Json<Vec<Member>>)> {
    let my_role = edu::require_org_role(&state.db, id, auth.id, MANAGERS).await?;
    let role = validation::one_of("role", &body.role, edu::ORG_ROLES)?;
    if role == "owner" && my_role != "owner" {
        return Err(AppError::Forbidden("only owners can add owners".into()));
    }
    let email = validation::normalize_email(&body.email)?;
    let user = users::id_by_email(&state.db, &email)
        .await?
        .ok_or_else(|| {
            AppError::Validation("no account uses this email; ask them to sign up first".into())
        })?;
    edu::add_org_member(&state.db, id, user, &role).await?;
    Ok((
        StatusCode::CREATED,
        Json(edu::list_org_members(&state.db, id).await?),
    ))
}

#[derive(Deserialize)]
pub struct RoleBody {
    role: String,
}

pub async fn update_org_member(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((id, user)): Path<(Uuid, Uuid)>,
    Json(body): Json<RoleBody>,
) -> AppResult<Json<Vec<Member>>> {
    let my_role = edu::require_org_role(&state.db, id, auth.id, MANAGERS).await?;
    let role = validation::one_of("role", &body.role, edu::ORG_ROLES)?;
    let target_role = edu::org_role(&state.db, id, user)
        .await?
        .ok_or(AppError::NotFound)?;
    if my_role != "owner" && (role == "owner" || target_role == "owner") {
        return Err(AppError::Forbidden("only owners can change owners".into()));
    }
    edu::set_org_member_role(&state.db, id, user, &role).await?;
    Ok(Json(edu::list_org_members(&state.db, id).await?))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenameBody {
    display_name: String,
}

fn validated_display_name(raw: &str) -> AppResult<String> {
    // Collapse internal whitespace so "Prénom  Nom" stays tidy.
    let collapsed = raw.split_whitespace().collect::<Vec<_>>().join(" ");
    validation::text("displayName", &collapsed, 1, 80)
}

/// Managers rename the students of their organization.
pub async fn rename_org_member(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((id, user)): Path<(Uuid, Uuid)>,
    Json(body): Json<RenameBody>,
) -> AppResult<Json<Vec<Member>>> {
    edu::require_org_role(&state.db, id, auth.id, MANAGERS).await?;
    let target_role = edu::org_role(&state.db, id, user)
        .await?
        .ok_or(AppError::NotFound)?;
    if target_role != "student" {
        return Err(AppError::Forbidden(
            "seuls les noms des élèves peuvent être modifiés".into(),
        ));
    }
    let name = validated_display_name(&body.display_name)?;
    users::set_display_name(&state.db, user, &name).await?;
    Ok(Json(edu::list_org_members(&state.db, id).await?))
}

/// Managers remove members; any member can remove themselves (leave).
pub async fn remove_org_member(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((id, user)): Path<(Uuid, Uuid)>,
) -> AppResult<StatusCode> {
    if user != auth.id {
        let my_role = edu::require_org_role(&state.db, id, auth.id, MANAGERS).await?;
        let target = edu::org_role(&state.db, id, user)
            .await?
            .ok_or(AppError::NotFound)?;
        if target == "owner" && my_role != "owner" {
            return Err(AppError::Forbidden("only owners can remove owners".into()));
        }
    }
    edu::remove_org_member(&state.db, id, user).await?;
    Ok(StatusCode::NO_CONTENT)
}

// --- Classes ---------------------------------------------------------------

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateClassBody {
    name: String,
    #[serde(default)]
    description: String,
    join_code: Option<String>,
}

pub async fn create_class(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(org): Path<Uuid>,
    Json(body): Json<CreateClassBody>,
) -> AppResult<(StatusCode, Json<Class>)> {
    edu::require_org_role(&state.db, org, auth.id, CLASS_CREATORS).await?;
    let name = validation::text("name", &body.name, 1, 120)?;
    let description = validation::text("description", &body.description, 0, 2000)?;
    let code = body
        .join_code
        .as_deref()
        .map(edu::normalize_join_code)
        .transpose()?;
    Ok((
        StatusCode::CREATED,
        Json(
            edu::create_class(
                &state.db,
                org,
                auth.id,
                &name,
                &description,
                code.as_deref(),
            )
            .await?,
        ),
    ))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClassQuery {
    organization_id: Option<Uuid>,
}

pub async fn list_classes(
    State(state): State<AppState>,
    auth: AuthUser,
    Query(q): Query<ClassQuery>,
) -> AppResult<Json<Vec<Class>>> {
    Ok(Json(
        edu::list_classes(&state.db, auth.id, q.organization_id).await?,
    ))
}

pub async fn get_class(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<Class>> {
    Ok(Json(edu::find_class(&state.db, auth.id, id).await?))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateClassBody {
    name: Option<String>,
    description: Option<String>,
    archived: Option<bool>,
    join_code: Option<String>,
    video_generation_blocked: Option<bool>,
}

pub async fn update_class(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
    Json(body): Json<UpdateClassBody>,
) -> AppResult<Json<Class>> {
    edu::require_class_teacher(&state.db, id, auth.id).await?;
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
    let code = body
        .join_code
        .as_deref()
        .map(edu::normalize_join_code)
        .transpose()?;
    edu::update_class(
        &state.db,
        id,
        name.as_deref(),
        description.as_deref(),
        body.archived,
        code.as_deref(),
        body.video_generation_blocked,
    )
    .await?;
    Ok(Json(edu::find_class(&state.db, auth.id, id).await?))
}

pub async fn delete_class(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<StatusCode> {
    edu::require_class_teacher(&state.db, id, auth.id).await?;
    edu::delete_class(&state.db, id).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn regenerate_code(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<Class>> {
    edu::require_class_teacher(&state.db, id, auth.id).await?;
    edu::regenerate_join_code(&state.db, id).await?;
    Ok(Json(edu::find_class(&state.db, auth.id, id).await?))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JoinBody {
    join_code: String,
}

/// `POST /api/v1/classes/join` — rate limited to slow down code guessing.
pub async fn join_class(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    auth: AuthUser,
    Json(body): Json<JoinBody>,
) -> AppResult<Json<Class>> {
    state.auth_limiter.check("class-join", ip)?;
    let code = edu::normalize_join_code(&body.join_code)?;
    let mut tx = state.db.begin().await?;
    let class_id = edu::join_class_by_code(&mut tx, auth.id, &code).await?;
    tx.commit().await?;
    Ok(Json(edu::find_class(&state.db, auth.id, class_id).await?))
}

pub async fn join_org(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    auth: AuthUser,
    Json(body): Json<JoinBody>,
) -> AppResult<Json<Organization>> {
    state.auth_limiter.check("org-join", ip)?;
    let code = edu::normalize_join_code(&body.join_code)?;
    let mut tx = state.db.begin().await?;
    let org = edu::join_org_by_code(&mut tx, auth.id, &code).await?;
    tx.commit().await?;
    Ok(Json(edu::find_org(&state.db, auth.id, org).await?))
}

pub async fn list_class_members(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<Vec<Member>>> {
    edu::require_class_member(&state.db, id, auth.id).await?;
    Ok(Json(edu::list_class_members(&state.db, id).await?))
}

#[derive(Deserialize)]
pub struct AddClassMemberBody {
    email: String,
    role: String,
}

pub async fn add_class_member(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
    Json(body): Json<AddClassMemberBody>,
) -> AppResult<(StatusCode, Json<Vec<Member>>)> {
    edu::require_class_teacher(&state.db, id, auth.id).await?;
    let role = validation::one_of("role", &body.role, edu::CLASS_ROLES)?;
    let email = validation::normalize_email(&body.email)?;
    let user = users::id_by_email(&state.db, &email)
        .await?
        .ok_or_else(|| AppError::Validation("no account uses this email".into()))?;
    edu::add_class_member(&state.db, id, user, &role, true).await?;
    Ok((
        StatusCode::CREATED,
        Json(edu::list_class_members(&state.db, id).await?),
    ))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AssignStudentBody {
    user_id: Uuid,
}

pub async fn assign_student(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
    Json(body): Json<AssignStudentBody>,
) -> AppResult<StatusCode> {
    edu::require_class_teacher(&state.db, id, auth.id).await?;
    edu::add_class_member(&state.db, id, body.user_id, "student", false).await?;
    Ok(StatusCode::NO_CONTENT)
}

/// Teachers rename the students of their class.
pub async fn rename_class_member(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((id, user)): Path<(Uuid, Uuid)>,
    Json(body): Json<RenameBody>,
) -> AppResult<Json<Vec<Member>>> {
    edu::require_class_teacher(&state.db, id, auth.id).await?;
    if !edu::is_class_student(&state.db, id, user).await? {
        return Err(AppError::Forbidden(
            "seuls les noms des élèves de cette classe peuvent être modifiés".into(),
        ));
    }
    let name = validated_display_name(&body.display_name)?;
    users::set_display_name(&state.db, user, &name).await?;
    Ok(Json(edu::list_class_members(&state.db, id).await?))
}

/// Teachers remove anyone; students can leave.
pub async fn remove_class_member(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((id, user)): Path<(Uuid, Uuid)>,
) -> AppResult<StatusCode> {
    if user == auth.id {
        edu::require_class_member(&state.db, id, auth.id).await?;
    } else {
        edu::require_class_teacher(&state.db, id, auth.id).await?;
    }
    edu::remove_class_member(&state.db, id, user).await?;
    Ok(StatusCode::NO_CONTENT)
}

// --- Assignments -----------------------------------------------------------

/// Distinguishes "field absent" (None) from "explicit null" (Some(None)).
fn nullable<'de, D, T>(d: D) -> Result<Option<Option<T>>, D::Error>
where
    D: Deserializer<'de>,
    T: Deserialize<'de>,
{
    Option::<T>::deserialize(d).map(Some)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateAssignmentBody {
    title: String,
    #[serde(default)]
    instructions: String,
    due_at: Option<DateTime<Utc>>,
}

pub async fn create_assignment(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(class): Path<Uuid>,
    Json(body): Json<CreateAssignmentBody>,
) -> AppResult<(StatusCode, Json<Assignment>)> {
    edu::require_class_teacher(&state.db, class, auth.id).await?;
    let title = validation::text("title", &body.title, 1, 200)?;
    let instructions = validation::text("instructions", &body.instructions, 0, 10_000)?;
    Ok((
        StatusCode::CREATED,
        Json(
            edu::create_assignment(
                &state.db,
                class,
                auth.id,
                &title,
                &instructions,
                body.due_at,
            )
            .await?,
        ),
    ))
}

pub async fn list_assignments(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(class): Path<Uuid>,
) -> AppResult<Json<Vec<Assignment>>> {
    edu::require_class_member(&state.db, class, auth.id).await?;
    Ok(Json(
        edu::list_assignments(&state.db, auth.id, class).await?,
    ))
}

/// Loads an assignment and the caller's role in its class (404 if none).
async fn assignment_access(
    state: &AppState,
    user: Uuid,
    id: Uuid,
) -> AppResult<(Assignment, String)> {
    let assignment = edu::find_assignment(&state.db, user, id).await?;
    let role = edu::require_class_member(&state.db, assignment.class_id, user).await?;
    Ok((assignment, role))
}

pub async fn get_assignment(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<Assignment>> {
    Ok(Json(assignment_access(&state, auth.id, id).await?.0))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateAssignmentBody {
    title: Option<String>,
    instructions: Option<String>,
    #[serde(default, deserialize_with = "nullable")]
    due_at: Option<Option<DateTime<Utc>>>,
}

pub async fn update_assignment(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
    Json(body): Json<UpdateAssignmentBody>,
) -> AppResult<Json<Assignment>> {
    let (_, role) = assignment_access(&state, auth.id, id).await?;
    if role != "teacher" {
        return Err(AppError::Forbidden(
            "only teachers can edit assignments".into(),
        ));
    }
    let title = body
        .title
        .as_deref()
        .map(|v| validation::text("title", v, 1, 200))
        .transpose()?;
    let instructions = body
        .instructions
        .as_deref()
        .map(|v| validation::text("instructions", v, 0, 10_000))
        .transpose()?;
    edu::update_assignment(
        &state.db,
        id,
        title.as_deref(),
        instructions.as_deref(),
        body.due_at,
    )
    .await?;
    Ok(Json(edu::find_assignment(&state.db, auth.id, id).await?))
}

pub async fn delete_assignment(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<StatusCode> {
    let (_, role) = assignment_access(&state, auth.id, id).await?;
    if role != "teacher" {
        return Err(AppError::Forbidden(
            "only teachers can delete assignments".into(),
        ));
    }
    edu::delete_assignment(&state.db, id).await?;
    Ok(StatusCode::NO_CONTENT)
}

// --- Submissions -----------------------------------------------------------

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubmitBody {
    project_id: Uuid,
    #[serde(default)]
    note: String,
}

/// `PUT /api/v1/assignments/{id}/submission` — student submits one of their projects.
pub async fn submit(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
    Json(body): Json<SubmitBody>,
) -> AppResult<Json<Submission>> {
    let (_, role) = assignment_access(&state, auth.id, id).await?;
    if role != "student" {
        return Err(AppError::Forbidden(
            "only students of this class can submit".into(),
        ));
    }
    projects::ensure_owned(&state.db, auth.id, body.project_id).await?;
    let note = validation::text("note", &body.note, 0, 2000)?;
    Ok(Json(
        edu::submit(&state.db, id, auth.id, body.project_id, &note).await?,
    ))
}

/// `DELETE /api/v1/assignments/{id}/submission`
pub async fn withdraw(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<StatusCode> {
    assignment_access(&state, auth.id, id).await?;
    edu::withdraw(&state.db, id, auth.id).await?;
    Ok(StatusCode::NO_CONTENT)
}

/// Teachers see every submission; students only their own.
pub async fn list_submissions(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<Vec<Submission>>> {
    let (_, role) = assignment_access(&state, auth.id, id).await?;
    let only = (role != "teacher").then_some(auth.id);
    Ok(Json(edu::list_submissions(&state.db, id, only).await?))
}

#[derive(Deserialize)]
pub struct ReviewBody {
    feedback: Option<String>,
    grade: Option<String>,
}

/// `PATCH /api/v1/submissions/{id}` — teacher feedback and grade.
pub async fn review(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
    Json(body): Json<ReviewBody>,
) -> AppResult<Json<Submission>> {
    let (_, class) = edu::submission_class(&state.db, id).await?;
    edu::require_class_teacher(&state.db, class, auth.id).await?;
    let feedback = body
        .feedback
        .as_deref()
        .map(|v| validation::text("feedback", v, 0, 10_000))
        .transpose()?;
    let grade = body
        .grade
        .as_deref()
        .map(|v| validation::text("grade", v, 0, 50))
        .transpose()?;
    Ok(Json(
        edu::review(&state.db, id, feedback.as_deref(), grade.as_deref()).await?,
    ))
}
