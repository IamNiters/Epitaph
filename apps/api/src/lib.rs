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

use crate::adapters::postgres::Databases;
use crate::config::Config;
use crate::state::AppState;

/// Construit l'application complète. Les connexions aux bases sont ouvertes
/// à la demande : aucune n'est tentée ici.
pub fn app(config: Config) -> Result<Router, sqlx::Error> {
    let db = Databases::connect_lazy(&config.database)?;
    Ok(routes::router(AppState::new(config, db)))
}
