use std::collections::BTreeSet;

use axum::{extract::State, http::StatusCode};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::{
    auth::AuthUser,
    error::{AppError, AppResult},
    extract::{Json, Path},
    modules::{admin, courses as db, education, validation},
    state::AppState,
};

#[derive(Default, Serialize)]
#[serde(rename_all = "camelCase")]
struct CourseAccess {
    can_edit: bool,
    has_class_access: bool,
    library_organization_id: Option<Uuid>,
}

async fn class_access(state: &AppState, user: Uuid, class: Uuid) -> AppResult<CourseAccess> {
    let role = education::class_role(&state.db, class, user).await?;
    let has_class_access = role.is_some();
    let can_edit =
        role.as_deref() == Some("teacher") || admin::is_site_admin(&state.db, user).await?;
    if !has_class_access {
        if !can_edit {
            return Err(AppError::NotFound);
        }
        education::require_class_exists(&state.db, class).await?;
    }
    Ok(CourseAccess {
        can_edit,
        has_class_access,
        ..Default::default()
    })
}

fn require_edit(can_edit: bool) -> AppResult<()> {
    if can_edit {
        Ok(())
    } else {
        Err(AppError::Forbidden(
            "Ce cours est en lecture seule pour votre compte.".into(),
        ))
    }
}

async fn require_library(state: &AppState, user: Uuid) -> AppResult<()> {
    if db::can_use_library(&state.db, user).await? {
        Ok(())
    } else {
        Err(AppError::Forbidden(
            "La bibliothèque est réservée à l’équipe pédagogique.".into(),
        ))
    }
}

async fn library_access(
    state: &AppState,
    user: Uuid,
    location: &db::CourseLocation,
) -> AppResult<bool> {
    if location.library_owner_id == Some(user) {
        return Ok(true);
    }
    let organization = location.library_organization_id.ok_or(AppError::NotFound)?;
    if admin::is_site_admin(&state.db, user).await? {
        return Ok(true);
    }
    match education::org_role(&state.db, organization, user)
        .await?
        .as_deref()
    {
        Some("owner" | "admin") => Ok(true),
        Some("teacher") => Ok(false),
        _ => Err(AppError::NotFound),
    }
}

#[derive(Deserialize)]
pub struct CoursePath {
    class: Option<Uuid>,
    course: Uuid,
}

impl CoursePath {
    async fn access(&self, state: &AppState, user: Uuid) -> AppResult<CourseAccess> {
        if let Some(class) = self.class {
            return class_access(state, user, class).await;
        }
        require_library(state, user).await?;
        let location = db::location(&state.db, self.course).await?;
        Ok(CourseAccess {
            can_edit: library_access(state, user, &location).await?,
            library_organization_id: location.library_organization_id,
            ..Default::default()
        })
    }
}

pub async fn list(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(class): Path<Uuid>,
) -> AppResult<Json<Vec<db::Course>>> {
    let access = class_access(&state, auth.id, class).await?;
    Ok(Json(
        db::list(&state.db, class, auth.id, access.can_edit).await?,
    ))
}

#[derive(Deserialize)]
pub struct CreateCourse {
    title: String,
    #[serde(default)]
    description: String,
}

pub async fn create(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(class): Path<Uuid>,
    Json(body): Json<CreateCourse>,
) -> AppResult<(StatusCode, Json<db::Course>)> {
    require_edit(class_access(&state, auth.id, class).await?.can_edit)?;
    create_at(
        &state,
        auth.id,
        db::CourseLocation {
            class_id: Some(class),
            ..Default::default()
        },
        body,
    )
    .await
}

async fn create_at(
    state: &AppState,
    user: Uuid,
    location: db::CourseLocation,
    body: CreateCourse,
) -> AppResult<(StatusCode, Json<db::Course>)> {
    let title = validation::text("title", &body.title, 1, 120)?;
    let description = validation::text("description", &body.description, 0, 2000)?;
    let class = location.class_id;
    let id = db::create(&state.db, location, &title, &description).await?;
    Ok((
        StatusCode::CREATED,
        Json(db::get(&state.db, class, id, user, true).await?),
    ))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CourseDetail {
    course: db::Course,
    lessons: Vec<db::Lesson>,
    #[serde(flatten)]
    access: CourseAccess,
}

pub async fn get(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(path): Path<CoursePath>,
) -> AppResult<Json<CourseDetail>> {
    let access = path.access(&state, auth.id).await?;
    let CoursePath { class, course } = path;
    let show_draft = access.can_edit || class.is_none();
    Ok(Json(CourseDetail {
        course: db::get(&state.db, class, course, auth.id, show_draft).await?,
        lessons: db::lessons(&state.db, class, course, auth.id, show_draft).await?,
        access,
    }))
}

#[derive(Deserialize)]
pub struct UpdateCourse {
    title: Option<String>,
    description: Option<String>,
    published: Option<bool>,
}

pub async fn update(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(path): Path<CoursePath>,
    Json(body): Json<UpdateCourse>,
) -> AppResult<StatusCode> {
    require_edit(path.access(&state, auth.id).await?.can_edit)?;
    let CoursePath { class, course } = path;
    if class.is_none() && body.published == Some(true) {
        return Err(AppError::Validation(
            "Affectez ce cours à une classe pour le publier.".into(),
        ));
    }
    let title = body
        .title
        .as_deref()
        .map(|value| validation::text("title", value, 1, 120))
        .transpose()?;
    let description = body
        .description
        .as_deref()
        .map(|value| validation::text("description", value, 0, 2000))
        .transpose()?;
    db::update(
        &state.db,
        class,
        course,
        title.as_deref(),
        description.as_deref(),
        body.published,
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
pub struct LessonBody {
    title: String,
    #[serde(default)]
    summary: String,
    #[serde(default)]
    objectives: String,
    content: String,
    minutes: i32,
}

impl LessonBody {
    fn validate(&self) -> AppResult<db::LessonContent<'_>> {
        validation::text("title", &self.title, 1, 120)?;
        validation::text("summary", &self.summary, 0, 2000)?;
        validation::text("objectives", &self.objectives, 0, 2000)?;
        validation::text("content", &self.content, 1, 30000)?;
        if !(1..=480).contains(&self.minutes) {
            return Err(AppError::Validation(
                "La durée doit être comprise entre 1 et 480 minutes.".into(),
            ));
        }
        Ok(db::LessonContent {
            title: self.title.trim(),
            summary: self.summary.trim(),
            objectives: self.objectives.trim(),
            content: self.content.trim(),
            minutes: self.minutes,
        })
    }
}

#[derive(Serialize)]
pub struct CreatedLesson {
    id: Uuid,
}

pub async fn add_lesson(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(path): Path<CoursePath>,
    Json(body): Json<LessonBody>,
) -> AppResult<(StatusCode, Json<CreatedLesson>)> {
    require_edit(path.access(&state, auth.id).await?.can_edit)?;
    let CoursePath { class, course } = path;
    let id = db::add_lesson(&state.db, class, course, body.validate()?).await?;
    Ok((StatusCode::CREATED, Json(CreatedLesson { id })))
}

pub async fn update_lesson(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(path): Path<LessonPath>,
    Json(body): Json<LessonBody>,
) -> AppResult<StatusCode> {
    let LessonPath {
        class,
        course,
        lesson,
    } = path;
    require_edit(
        CoursePath { class, course }
            .access(&state, auth.id)
            .await?
            .can_edit,
    )?;
    db::update_lesson(&state.db, class, course, lesson, body.validate()?).await?;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
pub struct LessonPath {
    class: Option<Uuid>,
    course: Uuid,
    lesson: Uuid,
}

pub async fn complete(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((class, course, lesson)): Path<(Uuid, Uuid, Uuid)>,
) -> AppResult<StatusCode> {
    db::complete(&state.db, class, course, lesson, auth.id).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn list_library(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<Vec<db::LibraryCourse>>> {
    require_library(&state, auth.id).await?;
    Ok(Json(db::list_library(&state.db, auth.id).await?))
}

pub async fn create_library(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(body): Json<CreateCourse>,
) -> AppResult<(StatusCode, Json<db::Course>)> {
    require_library(&state, auth.id).await?;
    create_at(
        &state,
        auth.id,
        db::CourseLocation {
            library_owner_id: Some(auth.id),
            ..Default::default()
        },
        body,
    )
    .await
}

pub async fn destinations(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<db::CourseDestinations>> {
    require_library(&state, auth.id).await?;
    Ok(Json(db::destinations(&state.db, auth.id).await?))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CopyCourse {
    #[serde(default)]
    class_ids: BTreeSet<Uuid>,
    #[serde(default)]
    organization_ids: BTreeSet<Uuid>,
    #[serde(default)]
    save_to_library: bool,
    #[serde(default)]
    publish: bool,
}

#[derive(Serialize)]
pub struct CopyResult {
    created: u64,
    existing: u64,
}

pub async fn copy(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(course): Path<Uuid>,
    Json(body): Json<CopyCourse>,
) -> AppResult<Json<CopyResult>> {
    require_library(&state, auth.id).await?;
    let source = db::location(&state.db, course).await?;
    if let Some(class) = source.class_id {
        require_edit(class_access(&state, auth.id, class).await?.can_edit)?;
    } else {
        library_access(&state, auth.id, &source).await?;
    }

    let total =
        body.class_ids.len() + body.organization_ids.len() + usize::from(body.save_to_library);
    if total == 0 {
        return Err(AppError::Validation(
            "Sélectionnez au moins une destination.".into(),
        ));
    }
    if body.save_to_library && source.library_owner_id.is_some()
        || source
            .class_id
            .is_some_and(|id| body.class_ids.contains(&id))
        || source
            .library_organization_id
            .is_some_and(|id| body.organization_ids.contains(&id))
    {
        return Err(AppError::Validation(
            "Choisissez une destination différente du cours source.".into(),
        ));
    }

    let allowed = db::destinations(&state.db, auth.id).await?;
    let classes: BTreeSet<_> = allowed
        .classes
        .iter()
        .filter(|class| !class.archived)
        .map(|class| class.id)
        .collect();
    let organizations: BTreeSet<_> = allowed.organizations.iter().map(|org| org.id).collect();
    if !body.class_ids.is_subset(&classes) || !body.organization_ids.is_subset(&organizations) {
        return Err(AppError::Forbidden(
            "Une des destinations est inaccessible ou archivée.".into(),
        ));
    }

    let mut destinations: Vec<_> = body
        .class_ids
        .iter()
        .map(|&id| db::CourseLocation {
            class_id: Some(id),
            ..Default::default()
        })
        .chain(body.organization_ids.iter().map(|&id| db::CourseLocation {
            library_organization_id: Some(id),
            ..Default::default()
        }))
        .collect();
    if body.save_to_library {
        destinations.push(db::CourseLocation {
            library_owner_id: Some(auth.id),
            ..Default::default()
        });
    }
    let created = db::copy_to(
        &state.db,
        course,
        &destinations,
        body.publish && !body.class_ids.is_empty(),
    )
    .await?;
    Ok(Json(CopyResult {
        created,
        existing: total as u64 - created,
    }))
}
