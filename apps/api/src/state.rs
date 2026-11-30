use std::sync::Arc;

use sqlx::PgPool;

use crate::{
    adapters::{ai::GenerationProvider, mailer::Mailer, storage::Storage},
    config::Config,
    rate_limit::RateLimiter,
};

#[derive(Clone)]
pub struct AppState {
    pub config: Arc<Config>,
    pub db: PgPool,
    pub storage: Arc<Storage>,
    pub ai: Arc<dyn GenerationProvider>,
    pub mailer: Arc<dyn Mailer>,
    pub auth_limiter: Arc<RateLimiter>,
    /// Used by the worker to download generation results.
    pub http: reqwest::Client,
}
