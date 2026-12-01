pub mod adapters;
pub mod auth;
pub mod config;
pub mod error;
pub mod extract;
pub mod modules;
pub mod rate_limit;
pub mod routes;
pub mod state;
pub mod worker;

use std::{sync::Arc, time::Duration};

use anyhow::Context;
use sqlx::{postgres::PgPoolOptions, PgPool};

use crate::{
    adapters::{
        ai::{GenerationProvider, NoProvider},
        kie::KieProvider,
        llm::{AnthropicModel, LanguageModel},
        mailer::{LogMailer, Mailer},
        storage::Storage,
    },
    config::{AppEnv, Config},
    rate_limit::RateLimiter,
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

    let ai: Arc<dyn GenerationProvider> = match (ai, &config.kie) {
        (Some(ai), _) => ai,
        (None, Some(kie)) => {
            tracing::info!("AI provider: KIE ({})", kie.base_url);
            Arc::new(KieProvider::new(kie)?)
        }
        (None, None) => {
            tracing::info!("AI provider: none configured (generation disabled)");
            Arc::new(NoProvider)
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
    let mailer = mailer.unwrap_or_else(|| {
        Arc::new(LogMailer {
            reveal_links: config.app_env == AppEnv::Development,
        })
    });

    Ok(AppState {
        auth_limiter: Arc::new(RateLimiter::per_minute(config.auth_rate_limit_per_minute)),
        llm,
        llm_limiter: Arc::new(RateLimiter::per_minute(config.llm_rate_limit_per_minute)),
        http: reqwest::Client::builder()
            .timeout(Duration::from_secs(300))
            .build()?,
        storage: Arc::new(storage),
        ai,
        mailer,
        db,
        config: Arc::new(config),
    })
}
