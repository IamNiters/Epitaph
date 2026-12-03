use std::sync::Arc;

use sqlx::PgPool;

use crate::{
    adapters::{ai::GenerationProvider, llm::LanguageModel, mailer::Mailer, storage::Storage},
    config::Config,
    modules::{kie_market::KieMarket, live::LiveHub},
    rate_limit::RateLimiter,
    secrets::SecretBox,
};

#[derive(Clone)]
pub struct AppState {
    pub config: Arc<Config>,
    pub db: PgPool,
    pub storage: Arc<Storage>,
    pub ai: Arc<dyn GenerationProvider>,
    pub kie_market: Arc<KieMarket>,
    pub mailer: Option<Arc<dyn Mailer>>,
    pub auth_limiter: Arc<RateLimiter>,
    /// Prompt assistant and Battle Prompt scoring; `None` disables them (503).
    pub llm: Option<Arc<dyn LanguageModel>>,
    pub llm_limiter: Arc<RateLimiter>,
    /// Encrypts provider keys at rest; `None` when `SECRETS_KEY` is unset.
    pub secrets: Option<SecretBox>,
    /// Live workflow rooms (presence, cursors, graph patches).
    pub live: Arc<LiveHub>,
    /// Used by the worker to download generation results.
    pub http: reqwest::Client,
}
