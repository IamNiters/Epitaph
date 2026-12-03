pub mod adapters;
pub mod auth;
pub mod config;
pub mod error;
pub mod extract;
pub mod modules;
pub mod rate_limit;
pub mod routes;
pub mod secrets;
pub mod state;
pub mod worker;

use std::{sync::Arc, time::Duration};

use anyhow::Context;
use sqlx::{postgres::PgPoolOptions, PgPool};

use crate::{
    adapters::{
        ai::GenerationProvider,
        kie::KieProvider,
        llm::{AnthropicModel, LanguageModel},
        mailer::{LogMailer, Mailer, ResendMailer},
        storage::Storage,
    },
    config::{AppEnv, Config},
    modules::kie_market::KieMarket,
    rate_limit::RateLimiter,
    secrets::SecretBox,
    state::AppState,
};

pub use routes::router;

pub async fn connect_db(config: &Config) -> anyhow::Result<PgPool> {
    let db = PgPoolOptions::new()
        .max_connections(10)
        .acquire_timeout(Duration::from_secs(5))
        .connect(&config.database_url)
        .await
        .context("cannot connect to PostgreSQL; is it running? (docker compose up -d --wait)")?;
    sqlx::migrate!("./migrations")
        .run(&db)
        .await
        .context("database migration failed")?;
    Ok(db)
}

/// Builds the shared state. `ai`/`mailer` overrides are used by tests.
pub async fn build_state(
    config: Config,
    db: PgPool,
    ai: Option<Arc<dyn GenerationProvider>>,
    mailer: Option<Arc<dyn Mailer>>,
) -> anyhow::Result<AppState> {
    let storage = Storage::from_config(&config.storage).await?;

    let ai: Arc<dyn GenerationProvider> = match ai {
        Some(ai) => ai,
        None => {
            tracing::info!(
                "AI provider: KIE ({}), keys set per user/class/organization",
                config.kie.base_url
            );
            Arc::new(KieProvider::new(&config.kie)?)
        }
    };
    let secrets = match &config.secrets_key {
        Some(key) => Some(SecretBox::from_base64(key)?),
        None => {
            tracing::warn!(
                "SECRETS_KEY not set: provider keys cannot be stored, generation is unavailable"
            );
            None
        }
    };
    let llm: Option<Arc<dyn LanguageModel>> = match &config.llm {
        Some(llm) => {
            tracing::info!("Language model: {}", llm.model);
            Some(Arc::new(AnthropicModel::new(llm)?))
        }
        None => {
            tracing::info!("Language model: none configured (assistant and scoring disabled)");
            None
        }
    };
    let mailer: Option<Arc<dyn Mailer>> = match (mailer, &config.resend) {
        (Some(mailer), _) => Some(mailer),
        (None, Some(resend)) => Some(Arc::new(ResendMailer::new(resend.clone())?)),
        (None, None) if config.app_env == AppEnv::Development => Some(Arc::new(LogMailer)),
        (None, None) => {
            tracing::warn!("Password reset email unavailable: Resend is not configured");
            None
        }
    };

    Ok(AppState {
        auth_limiter: Arc::new(RateLimiter::per_minute(config.auth_rate_limit_per_minute)),
        llm,
        secrets,
        llm_limiter: Arc::new(RateLimiter::per_minute(config.llm_rate_limit_per_minute)),
        live: Arc::new(Default::default()),
        http: reqwest::Client::builder()
            .timeout(Duration::from_secs(300))
            .build()?,
        storage: Arc::new(storage),
        kie_market: Arc::new(KieMarket::new()?),
        ai,
        mailer,
        db,
        config: Arc::new(config),
    })
}
