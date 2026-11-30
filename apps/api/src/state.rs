use std::sync::Arc;

use sqlx::PgPool;

use crate::{
    adapters::{ai::GenerationProvider, storage::LocalStorage},
    auth::jwt::JwtKeys,
    config::Config,
};

#[derive(Clone)]
pub struct AppState {
    pub config: Arc<Config>,
    pub db: PgPool,
    pub jwt: Arc<JwtKeys>,
    pub storage: Arc<LocalStorage>,
    pub ai: Arc<dyn GenerationProvider>,
}
