use std::{net::SocketAddr, path::PathBuf};

use anyhow::{bail, Context, Result};

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum AppEnv {
    Development,
    Production,
}

#[derive(Clone, Debug)]
pub struct Config {
    pub app_env: AppEnv,
    pub addr: SocketAddr,
    pub database_url: String,
    pub jwt_secret: String,
    pub jwt_ttl_hours: i64,
    pub cors_allowed_origins: Vec<String>,
    pub storage_dir: PathBuf,
    pub max_upload_bytes: usize,
}

const DEV_SECRET_PLACEHOLDER: &str = "change-me-local-dev-secret-at-least-32-chars";

fn var(name: &str) -> Option<String> {
    std::env::var(name)
        .ok()
        .map(|v| v.trim().to_owned())
        .filter(|v| !v.is_empty())
}

fn parse_or<T: std::str::FromStr>(name: &str, default: T) -> Result<T> {
    match var(name) {
        Some(v) => v
            .parse()
            .map_err(|_| anyhow::anyhow!("{name} has an invalid value: {v}")),
        None => Ok(default),
    }
}

impl Config {
    pub fn from_env() -> Result<Self> {
        let app_env = match var("APP_ENV").as_deref() {
            None | Some("development") => AppEnv::Development,
            Some("production") => AppEnv::Production,
            Some(other) => bail!("APP_ENV must be 'development' or 'production', got '{other}'"),
        };

        let host = var("API_HOST").unwrap_or_else(|| "127.0.0.1".into());
        let port: u16 = parse_or("API_PORT", 3000)?;
        let addr = format!("{host}:{port}")
            .parse()
            .with_context(|| format!("invalid API_HOST/API_PORT: {host}:{port}"))?;

        let database_url =
            var("DATABASE_URL").context("DATABASE_URL is required (see apps/api/.env.example)")?;

        let jwt_secret =
            var("JWT_SECRET").context("JWT_SECRET is required (see apps/api/.env.example)")?;
        if jwt_secret.len() < 32 {
            bail!("JWT_SECRET must be at least 32 characters");
        }
        if app_env == AppEnv::Production && jwt_secret == DEV_SECRET_PLACEHOLDER {
            bail!("JWT_SECRET still uses the example placeholder; set a real secret in production");
        }

        let cors_allowed_origins = var("CORS_ALLOWED_ORIGINS")
            .unwrap_or_else(|| "http://127.0.0.1:5173,http://localhost:5173".into())
            .split(',')
            .map(|s| s.trim().trim_end_matches('/').to_owned())
            .filter(|s| !s.is_empty())
            .collect();

        let max_upload_mb: usize = parse_or("MAX_UPLOAD_MB", 50)?;
        let jwt_ttl_hours: i64 = parse_or("JWT_TTL_HOURS", 24 * 7)?;
        if jwt_ttl_hours <= 0 {
            bail!("JWT_TTL_HOURS must be positive");
        }

        Ok(Self {
            app_env,
            addr,
            database_url,
            jwt_secret,
            jwt_ttl_hours,
            cors_allowed_origins,
            storage_dir: PathBuf::from(
                var("STORAGE_DIR").unwrap_or_else(|| "./data/uploads".into()),
            ),
            max_upload_bytes: max_upload_mb * 1024 * 1024,
        })
    }

    pub fn env_name(&self) -> &'static str {
        match self.app_env {
            AppEnv::Development => "development",
            AppEnv::Production => "production",
        }
    }
}
