mod admin;
mod auth;
mod battles;
mod billing;
mod catalog;
mod chat;
mod courses;
mod documents;
mod education;
mod generations;
mod health;
mod live;
mod media;
mod projects;
mod supervision;
mod waitlist;
mod workflows;

use axum::{
    extract::DefaultBodyLimit,
    http::{header, HeaderValue, Method},
    middleware,
    routing::{get, post},
    Router,
};
use tower_http::{cors::CorsLayer, trace::TraceLayer};

use crate::{auth::csrf_guard, error::AppError, state::AppState};

pub fn router(state: AppState) -> Router {
    let api = Router::new()
        // Auth & account
        .route("/auth/register", post(auth::register))
        .route("/auth/login", post(auth::login))
        .route("/auth/logout", post(auth::logout))
        .route("/auth/logout-all", post(auth::logout_all))
        .route("/auth/me", get(auth::me).patch(auth::update_me))
        .route("/auth/password/change", post(auth::change_password))
        .route("/auth/password/forgot", post(auth::forgot_password))
        .route("/auth/password/reset", post(auth::reset_password))
        // Projects & media
        .route("/projects", get(projects::list).post(projects::create))
        .route(
            "/projects/{id}",
            get(projects::get)
                .patch(projects::update)
                .delete(projects::delete),
        )
        .route(
            "/projects/{id}/media",
            get(media::list).post(media::upload).layer(
                // Multipart overhead on top of the file itself.
                DefaultBodyLimit::max(state.config.max_upload_bytes + 1024 * 1024),
            ),
        )
        .route("/media", get(media::list_mine))
        .route(
            "/media/{id}",
            get(media::get).patch(media::update).delete(media::delete),
        )
        // Layer studio documents
        .route(
            "/projects/{id}/documents",
            get(documents::list).post(documents::create),
        )
        .route(
            "/documents/{id}",
            get(documents::get)
                .patch(documents::update)
                .delete(documents::delete),
        )
        .route(
            "/documents/{id}/content",
            get(documents::get_content)
                .put(documents::put_content)
                .layer(DefaultBodyLimit::max(state.config.max_upload_bytes)),
        )
        .route(
            "/documents/{id}/thumbnail",
            get(documents::get_thumbnail).put(documents::put_thumbnail),
        )
        .route(
            "/projects/{id}/workflows",
            get(workflows::list).post(workflows::create),
        )
        .route(
            "/projects/{id}/workflows/{workflow_id}",
            get(workflows::get)
                .patch(workflows::update)
                .delete(workflows::delete),
        )
        .route(
            "/projects/{id}/workflows/{workflow_id}/collaborators",
            get(workflows::collaborators),
        )
        .route(
            "/projects/{id}/workflows/{workflow_id}/collaborators/{user_id}",
            axum::routing::put(workflows::set_collaborator).delete(workflows::remove_collaborator),
        )
        .route("/workflows/shared", get(workflows::shared))
        .route("/media/{id}/content", get(media::content))
        // Signed temporary links for AI providers (no session)
        .route("/public/media/{id}", get(media::public_content))
        // AI generation
        .route("/catalog/models", get(catalog::models))
        .route("/catalog/kie", get(catalog::market))
        .route("/catalog/kie/{*slug}", get(catalog::market_variants))
        .route(
            "/generations",
            get(generations::list).post(generations::create),
        )
        .route("/generations/permissions", get(generations::permissions))
        .route("/generations/{id}", get(generations::get))
        // Provider keys (bring your own KIE key) and budgets
        .route("/billing/sources", get(billing::sources))
        .route(
            "/billing/keys/me",
            get(billing::get_mine)
                .put(billing::put_mine)
                .delete(billing::delete_mine),
        )
        .route("/billing/keys/me/balance", get(billing::balance_mine))
        .route(
            "/billing/keys/{scope}/{id}",
            get(billing::get_scoped)
                .put(billing::put_scoped)
                .delete(billing::delete_scoped),
        )
        .route(
            "/billing/keys/{scope}/{id}/balance",
            get(billing::balance_scoped),
        )
        .route("/billing/keys/{scope}/{id}/members", get(billing::members))
        .route(
            "/billing/keys/{scope}/{id}/members/{user_id}",
            axum::routing::put(billing::set_member_limit),
        )
        // AI Studio right-sidebar chat
        .route(
            "/chat/messages",
            get(chat::list).post(chat::send).delete(chat::clear),
        )
        // Class galleries & Battle Prompt
        .route("/classes/{id}/gallery", get(media::class_gallery))
        .route(
            "/classes/{id}/battles",
            get(battles::list).post(battles::create),
        )
        .route("/battles/{id}/entries", post(battles::submit_entry))
        .route(
            "/battles/{id}/status",
            axum::routing::patch(battles::update_status),
        )
        .route("/battles/{id}/vote", post(battles::vote))
        // Education spaces
        .route(
            "/organizations",
            get(education::list_orgs).post(education::create_org),
        )
        .route(
            "/organizations/{id}",
            get(education::get_org)
                .patch(education::update_org)
                .delete(education::delete_org),
        )
        .route(
            "/organizations/{id}/members",
            get(education::list_org_members).post(education::add_org_member),
        )
        .route(
            "/organizations/{id}/members/{user_id}",
            axum::routing::patch(education::update_org_member).delete(education::remove_org_member),
        )
        .route(
            "/organizations/{id}/members/{user_id}/name",
            axum::routing::put(education::rename_org_member),
        )
        .route("/organizations/join", post(education::join_org))
        .route("/organizations/{id}/classes", post(education::create_class))
        .route("/classes", get(education::list_classes))
        .route("/classes/join", post(education::join_class))
        .route(
            "/classes/{id}",
            get(education::get_class)
                .patch(education::update_class)
                .delete(education::delete_class),
        )
        .route("/classes/{id}/join-code", post(education::regenerate_code))
        .route("/classes/{id}/students", post(education::assign_student))
        .route(
            "/classes/{class}/courses",
            get(courses::list).post(courses::create),
        )
        .route(
            "/classes/{class}/courses/{course}",
            get(courses::get).patch(courses::update),
        )
        .route(
            "/classes/{class}/courses/{course}/lessons",
            post(courses::add_lesson),
        )
        .route(
            "/classes/{class}/courses/{course}/lessons/{lesson}",
            axum::routing::put(courses::update_lesson),
        )
        .route(
            "/classes/{class}/courses/{course}/lessons/{lesson}/completion",
            axum::routing::put(courses::complete),
        )
        .route(
            "/course-library",
            get(courses::list_library).post(courses::create_library),
        )
        .route("/course-library/destinations", get(courses::destinations))
        .route(
            "/course-library/{course}",
            get(courses::get).patch(courses::update),
        )
        .route(
            "/course-library/{course}/lessons",
            post(courses::add_lesson),
        )
        .route(
            "/course-library/{course}/lessons/{lesson}",
            axum::routing::put(courses::update_lesson),
        )
        .route("/courses/{course}/copies", post(courses::copy))
        .route(
            "/classes/{id}/members",
            get(education::list_class_members).post(education::add_class_member),
        )
        .route(
            "/classes/{id}/members/{user_id}",
            axum::routing::delete(education::remove_class_member),
        )
        .route(
            "/classes/{id}/members/{user_id}/name",
            axum::routing::put(education::rename_class_member),
        )
        .route(
            "/classes/{id}/assignments",
            get(education::list_assignments).post(education::create_assignment),
        )
        .route(
            "/assignments/{id}",
            get(education::get_assignment)
                .patch(education::update_assignment)
                .delete(education::delete_assignment),
        )
        .route(
            "/assignments/{id}/submission",
            axum::routing::put(education::submit).delete(education::withdraw),
        )
        .route(
            "/assignments/{id}/submissions",
            get(education::list_submissions),
        )
        .route("/submissions/{id}", axum::routing::patch(education::review))
        // Supervision (teachers, site administrators) and live workflows
        .route("/supervision/users/{id}", get(supervision::workspace))
        .route("/live/workflows/{id}", get(live::workflow))
        // Site administration
        .route("/admin/organizations", get(admin::organizations))
        .route("/admin/media", get(admin::media))
        // Public
        .route("/waitlist", post(waitlist::join))
        .fallback(|| async { AppError::NotFound });

    Router::new()
        .route("/health", get(health::health))
        .nest("/api/v1", api)
        .fallback(|| async { AppError::NotFound })
        .layer(middleware::from_fn_with_state(state.clone(), csrf_guard))
        .layer(DefaultBodyLimit::max(1024 * 1024))
        .layer(cors(&state.config.cors_allowed_origins))
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

fn cors(origins: &[String]) -> CorsLayer {
    let origins: Vec<HeaderValue> = origins.iter().filter_map(|o| o.parse().ok()).collect();
    CorsLayer::new()
        .allow_origin(origins)
        .allow_credentials(true)
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::PATCH,
            Method::DELETE,
            Method::OPTIONS,
        ])
        .allow_headers([header::CONTENT_TYPE])
        .max_age(std::time::Duration::from_secs(600))
}
