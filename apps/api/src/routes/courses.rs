use axum::{extract::State, http::StatusCode};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::{
    auth::AuthUser,
    error::{AppError, AppResult},
    extract::{Json, Path},
    modules::{courses as db, education, validation},
    state::AppState,
};

pub async fn list(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(class): Path<Uuid>,
) -> AppResult<Json<Vec<db::Course>>> {
    let teacher = education::require_class_member(&state.db, class, auth.id).await? == "teacher";
    Ok(Json(db::list(&state.db, class, auth.id, teacher).await?))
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
    education::require_class_teacher(&state.db, class, auth.id).await?;
    let title = validation::text("title", &body.title, 1, 120)?;
    let description = validation::text("description", &body.description, 0, 2000)?;
    let id = db::create(&state.db, class, &title, &description).await?;
    Ok((
        StatusCode::CREATED,
        Json(db::get(&state.db, class, id, auth.id, true).await?),
    ))
}

#[derive(Serialize)]
pub struct CourseDetail {
    course: db::Course,
    lessons: Vec<db::Lesson>,
}

pub async fn get(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((class, course)): Path<(Uuid, Uuid)>,
) -> AppResult<Json<CourseDetail>> {
    let teacher = education::require_class_member(&state.db, class, auth.id).await? == "teacher";
    Ok(Json(CourseDetail {
        course: db::get(&state.db, class, course, auth.id, teacher).await?,
        lessons: db::lessons(&state.db, class, course, auth.id, teacher).await?,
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
    Path((class, course)): Path<(Uuid, Uuid)>,
    Json(body): Json<UpdateCourse>,
) -> AppResult<StatusCode> {
    education::require_class_teacher(&state.db, class, auth.id).await?;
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
    Path((class, course)): Path<(Uuid, Uuid)>,
    Json(body): Json<LessonBody>,
) -> AppResult<(StatusCode, Json<CreatedLesson>)> {
    education::require_class_teacher(&state.db, class, auth.id).await?;
    let id = db::add_lesson(&state.db, class, course, body.validate()?).await?;
    Ok((StatusCode::CREATED, Json(CreatedLesson { id })))
}

pub async fn update_lesson(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((class, course, lesson)): Path<(Uuid, Uuid, Uuid)>,
    Json(body): Json<LessonBody>,
) -> AppResult<StatusCode> {
    education::require_class_teacher(&state.db, class, auth.id).await?;
    db::update_lesson(&state.db, class, course, lesson, body.validate()?).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn complete(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((class, course, lesson)): Path<(Uuid, Uuid, Uuid)>,
) -> AppResult<StatusCode> {
    db::complete(&state.db, class, course, lesson, auth.id).await?;
    Ok(StatusCode::NO_CONTENT)
}
