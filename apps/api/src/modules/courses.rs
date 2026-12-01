use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::{AppError, AppResult};

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Course {
    pub id: Uuid,
    pub title: String,
    pub description: String,
    pub published: bool,
    pub lesson_count: i64,
    pub completed_count: i64,
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Lesson {
    pub id: Uuid,
    pub title: String,
    pub summary: String,
    pub objectives: String,
    pub content: String,
    pub minutes: i32,
    pub completed: bool,
}

pub struct LessonContent<'a> {
    pub title: &'a str,
    pub summary: &'a str,
    pub objectives: &'a str,
    pub content: &'a str,
    pub minutes: i32,
}

const COURSE_SELECT: &str = "SELECT c.id, c.title, c.description, c.published,
    (SELECT COUNT(*) FROM aula_lessons l WHERE l.course_id = c.id) AS lesson_count,
    (SELECT COUNT(*) FROM aula_lessons l JOIN aula_lesson_progress p ON p.lesson_id = l.id
        WHERE l.course_id = c.id AND p.user_id = $2) AS completed_count
    FROM aula_courses c WHERE c.class_id = $1 AND ($3 OR c.published)";

pub async fn list(db: &PgPool, class: Uuid, user: Uuid, teacher: bool) -> AppResult<Vec<Course>> {
    Ok(
        sqlx::query_as(&format!("{COURSE_SELECT} ORDER BY c.created_at, c.id"))
            .bind(class)
            .bind(user)
            .bind(teacher)
            .fetch_all(db)
            .await?,
    )
}

pub async fn get(
    db: &PgPool,
    class: Uuid,
    course: Uuid,
    user: Uuid,
    teacher: bool,
) -> AppResult<Course> {
    sqlx::query_as(&format!("{COURSE_SELECT} AND c.id = $4"))
        .bind(class)
        .bind(user)
        .bind(teacher)
        .bind(course)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::NotFound)
}

pub async fn create(db: &PgPool, class: Uuid, title: &str, description: &str) -> AppResult<Uuid> {
    Ok(sqlx::query_scalar(
        "INSERT INTO aula_courses (class_id, title, description) VALUES ($1, $2, $3) RETURNING id",
    )
    .bind(class)
    .bind(title)
    .bind(description)
    .fetch_one(db)
    .await?)
}

pub async fn update(
    db: &PgPool,
    class: Uuid,
    course: Uuid,
    title: Option<&str>,
    description: Option<&str>,
    published: Option<bool>,
) -> AppResult<()> {
    let updated = sqlx::query(
        "UPDATE aula_courses SET title = COALESCE($3, title), description = COALESCE($4, description),
            published = COALESCE($5, published)
         WHERE class_id = $1 AND id = $2
            AND ($5 IS DISTINCT FROM true OR EXISTS (SELECT 1 FROM aula_lessons WHERE course_id = $2))",
    )
    .bind(class)
    .bind(course)
    .bind(title)
    .bind(description)
    .bind(published)
    .execute(db)
    .await?;
    if updated.rows_affected() == 0 {
        let exists: bool = sqlx::query_scalar(
            "SELECT EXISTS (SELECT 1 FROM aula_courses WHERE class_id = $1 AND id = $2)",
        )
        .bind(class)
        .bind(course)
        .fetch_one(db)
        .await?;
        return Err(if exists {
            AppError::Validation("Ajoutez au moins une leçon avant de publier le cours.".into())
        } else {
            AppError::NotFound
        });
    }
    Ok(())
}

pub async fn lessons(
    db: &PgPool,
    class: Uuid,
    course: Uuid,
    user: Uuid,
    teacher: bool,
) -> AppResult<Vec<Lesson>> {
    Ok(sqlx::query_as(
        "SELECT l.id, l.title, l.summary, l.objectives, l.content, l.minutes, p.user_id IS NOT NULL AS completed
         FROM aula_lessons l JOIN aula_courses c ON c.id = l.course_id
         LEFT JOIN aula_lesson_progress p ON p.lesson_id = l.id AND p.user_id = $3
         WHERE c.class_id = $1 AND c.id = $2 AND ($4 OR c.published)
         ORDER BY l.position",
    )
    .bind(class)
    .bind(course)
    .bind(user)
    .bind(teacher)
    .fetch_all(db)
    .await?)
}

pub async fn add_lesson(
    db: &PgPool,
    class: Uuid,
    course: Uuid,
    lesson: LessonContent<'_>,
) -> AppResult<Uuid> {
    let mut tx = db.begin().await?;
    sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM aula_courses WHERE id = $1 AND class_id = $2 FOR UPDATE",
    )
    .bind(course)
    .bind(class)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or(AppError::NotFound)?;
    let id = sqlx::query_scalar(
        "INSERT INTO aula_lessons (course_id, position, title, summary, objectives, content, minutes)
         SELECT $1, COALESCE(MAX(position), 0) + 1, $2, $3, $4, $5, $6
         FROM aula_lessons WHERE course_id = $1 RETURNING id",
    )
    .bind(course)
    .bind(lesson.title)
    .bind(lesson.summary)
    .bind(lesson.objectives)
    .bind(lesson.content)
    .bind(lesson.minutes)
    .fetch_one(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(id)
}

pub async fn update_lesson(
    db: &PgPool,
    class: Uuid,
    course: Uuid,
    id: Uuid,
    lesson: LessonContent<'_>,
) -> AppResult<()> {
    sqlx::query_scalar::<_, Uuid>(
        "UPDATE aula_lessons l SET title = $4, summary = $5, objectives = $6, content = $7, minutes = $8
         FROM aula_courses c WHERE c.class_id = $1 AND c.id = $2 AND l.course_id = c.id AND l.id = $3
         RETURNING l.id",
    )
    .bind(class)
    .bind(course)
    .bind(id)
    .bind(lesson.title)
    .bind(lesson.summary)
    .bind(lesson.objectives)
    .bind(lesson.content)
    .bind(lesson.minutes)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)?;
    Ok(())
}

pub async fn complete(
    db: &PgPool,
    class: Uuid,
    course: Uuid,
    lesson: Uuid,
    user: Uuid,
) -> AppResult<()> {
    let mut tx = db.begin().await?;
    sqlx::query_scalar::<_, Uuid>(
        "SELECT l.id FROM aula_lessons l JOIN aula_courses c ON c.id = l.course_id
         JOIN class_members cm ON cm.class_id = c.class_id AND cm.user_id = $4 AND cm.role = 'student'
         WHERE c.class_id = $1 AND c.id = $2 AND l.id = $3 AND c.published FOR SHARE OF c, cm",
    )
    .bind(class)
    .bind(course)
    .bind(lesson)
    .bind(user)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or(AppError::NotFound)?;
    sqlx::query("INSERT INTO aula_lesson_progress (lesson_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING")
        .bind(lesson)
        .bind(user)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(())
}
