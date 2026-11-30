//! Erreur commune des handlers HTTP.
//!
//! Toute erreur renvoyée au client suit le même format JSON :
//! `{ "error": { "code": "...", "message": "..." } }`. Les détails internes
//! sont journalisés côté serveur et ne sont jamais exposés.

use axum::Json;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde::Serialize;

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("ressource introuvable")]
    NotFound,
    #[error("service indisponible : {0}")]
    Unavailable(String),
    #[error("erreur interne : {0}")]
    Internal(String),
}

#[derive(Serialize)]
struct ErrorBody {
    error: ErrorDetail,
}

#[derive(Serialize)]
struct ErrorDetail {
    code: &'static str,
    message: &'static str,
}

impl AppError {
    fn status_and_code(&self) -> (StatusCode, &'static str, &'static str) {
        match self {
            Self::NotFound => (StatusCode::NOT_FOUND, "not_found", "Ressource introuvable."),
            Self::Unavailable(_) => (
                StatusCode::SERVICE_UNAVAILABLE,
                "unavailable",
                "Service temporairement indisponible.",
            ),
            Self::Internal(_) => (
                StatusCode::INTERNAL_SERVER_ERROR,
                "internal_error",
                "Une erreur interne est survenue.",
            ),
        }
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        match &self {
            Self::Internal(detail) => tracing::error!(%detail, "erreur interne"),
            Self::Unavailable(detail) => tracing::warn!(%detail, "service indisponible"),
            Self::NotFound => {}
        }
        let (status, code, message) = self.status_and_code();
        (
            status,
            Json(ErrorBody {
                error: ErrorDetail { code, message },
            }),
        )
            .into_response()
    }
}
