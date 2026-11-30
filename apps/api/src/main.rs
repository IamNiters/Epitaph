mod adapters;
mod auth;
mod config;
mod error;
mod extract;
mod modules;
mod routes;
mod state;

use std::{sync::Arc, time::Duration};

use anyhow::Context;
use sqlx::postgres::PgPoolOptions;
use tracing_subscriber::EnvFilter;

use crate::{
    adapters::{ai::NoProvider, storage::LocalStorage},
    auth::jwt::JwtKeys,
    config::Config,
    state::AppState,
};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    // A missing .env is fine: variables may come from the real environment.
    let _ = dotenvy::dotenv();

    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| EnvFilter::new("epitaph_api=debug,tower_http=info,info")),
        )
        .init();

    let config = Config::from_env()?;

    let db = PgPoolOptions::new()
        .max_connections(10)
        .acquire_timeout(Duration::from_secs(5))
        .connect(&config.database_url)
        .await
        .context("cannot connect to PostgreSQL; is it running? (docker compose up -d postgres)")?;
    sqlx::migrate!("./migrations")
        .run(&db)
        .await
        .context("database migration failed")?;

    let storage = LocalStorage::new(config.storage_dir.clone()).await?;
    tracing::info!(dir = %storage.root().display(), "media storage ready");

    let state = AppState {
        jwt: Arc::new(JwtKeys::new(&config.jwt_secret, config.jwt_ttl_hours)),
        storage: Arc::new(storage),
        ai: Arc::new(NoProvider),
        db,
        config: Arc::new(config),
    };

    let addr = state.config.addr;
    let app = routes::router(state);
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .with_context(|| format!("cannot bind {addr}"))?;
    tracing::info!("EPITAPH API listening on http://{addr}");

    axum::serve(listener, app)
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
            tracing::info!("shutting down");
        })
        .await?;
    Ok(())
}
