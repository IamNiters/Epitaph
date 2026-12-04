use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::{AppError, AppResult};

use super::{admin::is_site_admin_sql, education::EFFECTIVE_ROLE};

#[derive(Default, FromRow)]
pub struct CourseLocation {
    pub class_id: Option<Uuid>,
    pub library_owner_id: Option<Uuid>,
    pub library_organization_id: Option<Uuid>,
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct LibraryCourse {
    pub id: Uuid,
    pub title: String,
    pub description: String,
    pub lesson_count: i64,
    pub organization_id: Option<Uuid>,
    pub organization_name: Option<String>,
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct CourseClass {
    pub id: Uuid,
    pub name: String,
    pub organization_id: Uuid,
    pub organization_name: String,
    pub archived: bool,
}

#[derive(Serialize, FromRow)]
pub struct CourseOrganization {
    pub id: Uuid,
    pub name: String,
}

#[derive(Serialize)]
pub struct CourseDestinations {
    pub classes: Vec<CourseClass>,
    pub organizations: Vec<CourseOrganization>,
}

pub async fn can_use_library(db: &PgPool, user: Uuid) -> AppResult<bool> {
    Ok(sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM users WHERE id = $1 AND role IN ('admin', 'teacher'))
             OR EXISTS (SELECT 1 FROM organization_members WHERE user_id = $1 AND role <> 'student')
             OR EXISTS (SELECT 1 FROM class_members WHERE user_id = $1 AND role = 'teacher')",
    )
    .bind(user)
    .fetch_one(db)
    .await?)
}

pub async fn list_library(db: &PgPool, user: Uuid) -> AppResult<Vec<LibraryCourse>> {
    Ok(sqlx::query_as(&format!(
        "SELECT c.id, c.title, c.description, o.id AS organization_id, o.name AS organization_name,
            (SELECT COUNT(*) FROM aula_lessons l WHERE l.course_id = c.id) AS lesson_count
         FROM aula_courses c
         LEFT JOIN organizations o ON o.id = c.library_organization_id
         LEFT JOIN organization_members om ON om.organization_id = o.id AND om.user_id = $1
         WHERE c.library_owner_id = $1 OR (o.id IS NOT NULL AND (om.role <> 'student' OR {}))
         ORDER BY o.name NULLS FIRST, c.title, c.id",
        is_site_admin_sql(1)
    ))
    .bind(user)
    .fetch_all(db)
    .await?)
}

pub async fn location(db: &PgPool, course: Uuid) -> AppResult<CourseLocation> {
    sqlx::query_as(
        "SELECT class_id, library_owner_id, library_organization_id FROM aula_courses WHERE id = $1",
    )
    .bind(course)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}

pub async fn destinations(db: &PgPool, user: Uuid) -> AppResult<CourseDestinations> {
    let site_admin = is_site_admin_sql(1);
    let classes = sqlx::query_as(&format!(
        "SELECT c.id, c.name, c.organization_id, o.name AS organization_name, c.archived
         FROM classes c JOIN organizations o ON o.id = c.organization_id
         LEFT JOIN class_members cm ON cm.class_id = c.id AND cm.user_id = $1
         LEFT JOIN organization_members om ON om.organization_id = o.id AND om.user_id = $1
         WHERE {EFFECTIVE_ROLE} = 'teacher' OR {site_admin}
         ORDER BY o.name, o.id, c.name, c.id"
    ))
    .bind(user)
    .fetch_all(db)
    .await?;
    let organizations = sqlx::query_as(&format!(
        "SELECT o.id, o.name FROM organizations o
         LEFT JOIN organization_members om ON om.organization_id = o.id AND om.user_id = $1
         WHERE om.role IN ('owner', 'admin', 'teacher') OR {site_admin}
         ORDER BY o.name, o.id"
    ))
    .bind(user)
    .fetch_all(db)
    .await?;
    Ok(CourseDestinations {
        classes,
        organizations,
    })
}

pub async fn copy_to(
    db: &PgPool,
    source: Uuid,
    destinations: &[CourseLocation],
    publish: bool,
) -> AppResult<u64> {
    let mut tx = db.begin().await?;
    let has_lessons: bool = sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM aula_lessons WHERE course_id = c.id)
         FROM aula_courses c WHERE c.id = $1 FOR SHARE",
    )
    .bind(source)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or(AppError::NotFound)?;
    if publish && !has_lessons {
        return Err(AppError::Validation(
            "Ajoutez au moins une leçon avant de publier le cours.".into(),
        ));
    }

    let classes: Vec<_> = destinations.iter().map(|d| d.class_id).collect();
    let owners: Vec<_> = destinations.iter().map(|d| d.library_owner_id).collect();
    let organizations: Vec<_> = destinations
        .iter()
        .map(|d| d.library_organization_id)
        .collect();
    let created: i64 = sqlx::query_scalar(
        "WITH copies AS (
            INSERT INTO aula_courses
                (class_id, library_owner_id, library_organization_id, title, description, published, source_course_id)
            SELECT d.class_id, d.owner_id, d.organization_id, c.title, c.description,
                   d.class_id IS NOT NULL AND $5, c.id
            FROM aula_courses c
            CROSS JOIN unnest($2::uuid[], $3::uuid[], $4::uuid[]) AS d(class_id, owner_id, organization_id)
            WHERE c.id = $1
            ON CONFLICT (source_course_id, class_id, library_owner_id, library_organization_id)
                WHERE source_course_id IS NOT NULL DO NOTHING
            RETURNING id
         ), lessons AS (
            INSERT INTO aula_lessons (course_id, position, title, summary, objectives, content, minutes)
            SELECT c.id, l.position, l.title, l.summary, l.objectives, l.content, l.minutes
            FROM copies c CROSS JOIN aula_lessons l WHERE l.course_id = $1
         )
         SELECT COUNT(*) FROM copies",
    )
    .bind(source)
    .bind(classes)
    .bind(owners)
    .bind(organizations)
    .bind(publish)
    .fetch_one(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(created as u64)
}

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
    FROM aula_courses c";

pub async fn list(db: &PgPool, class: Uuid, user: Uuid, teacher: bool) -> AppResult<Vec<Course>> {
    Ok(sqlx::query_as(&format!(
        "{COURSE_SELECT} WHERE c.class_id = $1 AND ($3 OR c.published) ORDER BY c.created_at, c.id"
    ))
    .bind(class)
    .bind(user)
    .bind(teacher)
    .fetch_all(db)
    .await?)
}

pub async fn get(
    db: &PgPool,
    class: Option<Uuid>,
    course: Uuid,
    user: Uuid,
    teacher: bool,
) -> AppResult<Course> {
    sqlx::query_as(&format!(
        "{COURSE_SELECT} WHERE c.class_id IS NOT DISTINCT FROM $1 AND ($3 OR c.published) AND c.id = $4"
    ))
        .bind(class)
        .bind(user)
        .bind(teacher)
        .bind(course)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::NotFound)
}

pub async fn create(
    db: &PgPool,
    location: CourseLocation,
    title: &str,
    description: &str,
) -> AppResult<Uuid> {
    Ok(sqlx::query_scalar(
        "INSERT INTO aula_courses (class_id, library_owner_id, library_organization_id, title, description)
         VALUES ($1, $2, $3, $4, $5) RETURNING id",
    )
    .bind(location.class_id)
    .bind(location.library_owner_id)
    .bind(location.library_organization_id)
    .bind(title)
    .bind(description)
    .fetch_one(db)
    .await?)
}

pub async fn update(
    db: &PgPool,
    class: Option<Uuid>,
    course: Uuid,
    title: Option<&str>,
    description: Option<&str>,
    published: Option<bool>,
) -> AppResult<()> {
    let updated = sqlx::query(
        "UPDATE aula_courses SET title = COALESCE($3, title), description = COALESCE($4, description),
            published = COALESCE($5, published)
         WHERE class_id IS NOT DISTINCT FROM $1 AND id = $2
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
            "SELECT EXISTS (SELECT 1 FROM aula_courses WHERE class_id IS NOT DISTINCT FROM $1 AND id = $2)",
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
    class: Option<Uuid>,
    course: Uuid,
    user: Uuid,
    teacher: bool,
) -> AppResult<Vec<Lesson>> {
    Ok(sqlx::query_as(
        "SELECT l.id, l.title, l.summary, l.objectives, l.content, l.minutes, p.user_id IS NOT NULL AS completed
         FROM aula_lessons l JOIN aula_courses c ON c.id = l.course_id
         LEFT JOIN aula_lesson_progress p ON p.lesson_id = l.id AND p.user_id = $3
         WHERE c.class_id IS NOT DISTINCT FROM $1 AND c.id = $2 AND ($4 OR c.published)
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
    class: Option<Uuid>,
    course: Uuid,
    lesson: LessonContent<'_>,
) -> AppResult<Uuid> {
    let mut tx = db.begin().await?;
    sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM aula_courses WHERE id = $1 AND class_id IS NOT DISTINCT FROM $2 FOR UPDATE",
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
    class: Option<Uuid>,
    course: Uuid,
    id: Uuid,
    lesson: LessonContent<'_>,
) -> AppResult<()> {
    sqlx::query_scalar::<_, Uuid>(
        "UPDATE aula_lessons l SET title = $4, summary = $5, objectives = $6, content = $7, minutes = $8
         FROM aula_courses c WHERE c.class_id IS NOT DISTINCT FROM $1 AND c.id = $2
           AND l.course_id = c.id AND l.id = $3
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
