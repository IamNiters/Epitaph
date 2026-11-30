//! API REST d'EPITAPH.
//!
//! Organisation :
//! - `routes` : routes HTTP et middlewares ;
//! - `modules` : domaines métier ;
//! - `services` : cas d'usage et orchestration ;
//! - `adapters` : PostgreSQL, stockage objet, fournisseurs IA.

pub mod adapters;
pub mod config;
pub mod error;
pub mod modules;
pub mod routes;
pub mod services;
pub mod state;

use axum::Router;

use crate::config::Config;
use crate::state::AppState;

/// Construit l'application complète à partir de sa configuration.
pub fn app(config: Config) -> Router {
    routes::router(AppState::new(config))
}
