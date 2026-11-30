mod auth;
mod catalog;
mod generations;
mod health;
mod media;
mod projects;
mod waitlist;

use axum::{
    extract::DefaultBodyLimit,
    http::{header, HeaderValue, Method},
    routing::get,
    Router,
};
use tower_http::{cors::CorsLayer, trace::TraceLayer};

use crate::{error::AppError, state::AppState};

pub fn router(state: AppState) -> Router {
    let api = Router::new()
        .route("/auth/register", axum::routing::post(auth::register))
        .route("/auth/login", axum::routing::post(auth::login))
        .route("/auth/me", get(auth::me).patch(auth::update_me))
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
        .route("/media/{id}", get(media::get).delete(media::delete))
        .route("/media/{id}/content", get(media::content))
        .route("/catalog/models", get(catalog::models))
        .route(
            "/generations",
            get(generations::list).post(generations::create),
        )
        .route("/generations/{id}", get(generations::get))
        .route("/waitlist", axum::routing::post(waitlist::join))
        .fallback(|| async { AppError::NotFound });

    Router::new()
        .route("/health", get(health::health))
        .nest("/api/v1", api)
        .fallback(|| async { AppError::NotFound })
        .layer(DefaultBodyLimit::max(1024 * 1024))
        .layer(cors(&state.config.cors_allowed_origins))
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

fn cors(origins: &[String]) -> CorsLayer {
    let origins: Vec<HeaderValue> = origins.iter().filter_map(|o| o.parse().ok()).collect();
    CorsLayer::new()
        .allow_origin(origins)
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PATCH,
            Method::DELETE,
            Method::OPTIONS,
        ])
        .allow_headers([header::AUTHORIZATION, header::CONTENT_TYPE])
        .max_age(std::time::Duration::from_secs(600))
}
