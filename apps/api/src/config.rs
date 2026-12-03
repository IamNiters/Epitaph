use std::{net::SocketAddr, path::PathBuf, time::Duration};

use anyhow::{bail, Context, Result};

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum AppEnv {
    Development,
    Production,
}

#[derive(Clone, Debug)]
pub enum StorageConfig {
    Local {
        dir: PathBuf,
    },
    S3 {
        endpoint: Option<String>,
        bucket: String,
        region: String,
        access_key_id: String,
        secret_access_key: String,
        allow_http: bool,
    },
}

#[derive(Clone, Debug)]
pub struct KieConfig {
    pub base_url: String,
}

/// Language model (Claude Messages API) for the GraphLabs assistant and
/// Battle Prompt scoring.
#[derive(Clone, Debug)]
pub struct LlmConfig {
    pub api_key: String,
    pub model: String,
    pub base_url: String,
}

#[derive(Clone)]
pub struct ResendConfig {
    pub api_key: String,
    pub from: String,
}

#[derive(Clone)]
pub struct Config {
    pub app_env: AppEnv,
    pub addr: SocketAddr,
    pub database_url: String,
    /// Public URL of the frontend, used to build links sent to users (password reset).
    pub public_app_url: String,
    pub resend: Option<ResendConfig>,
    pub session_ttl_hours: i64,
    pub cookie_secure: bool,
    pub cors_allowed_origins: Vec<String>,
    pub storage: StorageConfig,
    pub max_upload_bytes: usize,
    pub kie: KieConfig,
    /// Base64 AES-256 key encrypting stored provider keys (`SECRETS_KEY`).
    /// Without it, keys cannot be saved and generation is unavailable.
    pub secrets_key: Option<String>,
    pub llm: Option<LlmConfig>,
    /// Requests per minute per IP on language-model endpoints.
    pub llm_rate_limit_per_minute: u32,
    pub generation_poll_interval: Duration,
    pub auth_rate_limit_per_minute: u32,
    /// Behind a reverse proxy: take the client IP from the last
    /// X-Forwarded-For entry (the one the proxy appended).
    pub trust_proxy: bool,
}

fn var(name: &str) -> Option<String> {
    std::env::var(name)
        .ok()
        .map(|v| v.trim().to_owned())
        .filter(|v| !v.is_empty())
}

fn required(name: &str) -> Result<String> {
    var(name).with_context(|| format!("{name} is required (see apps/api/.env.example)"))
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
        let production = app_env == AppEnv::Production;

        let host = var("API_HOST").unwrap_or_else(|| "127.0.0.1".into());
        let port: u16 = parse_or("API_PORT", 3000)?;
        let addr = format!("{host}:{port}")
            .parse()
            .with_context(|| format!("invalid API_HOST/API_PORT: {host}:{port}"))?;

        let session_ttl_hours: i64 = parse_or("SESSION_TTL_HOURS", 24 * 14)?;
        if session_ttl_hours <= 0 {
            bail!("SESSION_TTL_HOURS must be positive");
        }

        let cors_allowed_origins = var("CORS_ALLOWED_ORIGINS")
            .unwrap_or_else(|| "http://127.0.0.1:5173,http://localhost:5173".into())
            .split(',')
            .map(|s| s.trim().trim_end_matches('/').to_owned())
            .filter(|s| !s.is_empty())
            .collect();

        let storage = match var("STORAGE_BACKEND").as_deref() {
            None | Some("local") => StorageConfig::Local {
                dir: PathBuf::from(var("STORAGE_DIR").unwrap_or_else(|| "./data/uploads".into())),
            },
            Some("s3") => StorageConfig::S3 {
                endpoint: var("S3_ENDPOINT"),
                bucket: required("S3_BUCKET")?,
                region: var("S3_REGION").unwrap_or_else(|| "us-east-1".into()),
                access_key_id: required("S3_ACCESS_KEY_ID")?,
                secret_access_key: required("S3_SECRET_ACCESS_KEY")?,
                allow_http: var("S3_ENDPOINT").is_some_and(|e| e.starts_with("http://")),
            },
            Some(other) => bail!("STORAGE_BACKEND must be 'local' or 's3', got '{other}'"),
        };

        // Generation is paid with keys set by users, classes or organizations
        // (modules::billing); there is no server-wide KIE key any more.
        if var("KIE_API_KEY").is_some() {
            tracing::warn!(
                "KIE_API_KEY is ignored: each user, class or organization sets its own key"
            );
        }
        let kie = KieConfig {
            base_url: var("KIE_API_BASE_URL")
                .unwrap_or_else(|| "https://api.kie.ai".into())
                .trim_end_matches('/')
                .to_owned(),
        };

        let llm = var("ANTHROPIC_API_KEY").map(|api_key| LlmConfig {
            api_key,
            model: var("LLM_MODEL").unwrap_or_else(|| "claude-opus-5-5".into()),
            base_url: var("ANTHROPIC_BASE_URL")
                .unwrap_or_else(|| "https://api.anthropic.com".into())
                .trim_end_matches('/')
                .to_owned(),
        });

        let max_upload_mb: usize = parse_or("MAX_UPLOAD_MB", 50)?;
        let resend = match (var("RESEND_API_KEY"), var("PASSWORD_RESET_FROM")) {
            (Some(api_key), Some(from)) => Some(ResendConfig { api_key, from }),
            (None, None) => None,
            _ => bail!("RESEND_API_KEY and PASSWORD_RESET_FROM must be set together"),
        };

        Ok(Self {
            app_env,
            addr,
            database_url: required("DATABASE_URL")?,
            public_app_url: var("PUBLIC_APP_URL")
                .unwrap_or_else(|| "http://127.0.0.1:5173".into())
                .trim_end_matches('/')
                .to_owned(),
            resend,
            session_ttl_hours,
            cookie_secure: parse_or("COOKIE_SECURE", production)?,
            cors_allowed_origins,
            storage,
            max_upload_bytes: max_upload_mb * 1024 * 1024,
            kie,
            secrets_key: var("SECRETS_KEY"),
            llm,
            llm_rate_limit_per_minute: parse_or("LLM_RATE_LIMIT_PER_MINUTE", 20)?,
            generation_poll_interval: Duration::from_secs(parse_or("GENERATION_POLL_SECONDS", 5)?),
            auth_rate_limit_per_minute: parse_or("AUTH_RATE_LIMIT_PER_MINUTE", 10)?,
            trust_proxy: parse_or("TRUST_PROXY", false)?,
        })
    }

    pub fn env_name(&self) -> &'static str {
        match self.app_env {
            AppEnv::Development => "development",
            AppEnv::Production => "production",
        }
    }

    /// Configuration for tests and tools: local storage, no provider.
    pub fn for_tests(database_url: String, storage_dir: PathBuf) -> Self {
        Self {
            app_env: AppEnv::Development,
            addr: "127.0.0.1:0".parse().unwrap(),
            database_url,
            public_app_url: "http://127.0.0.1:5173".into(),
            resend: None,
            session_ttl_hours: 24,
            cookie_secure: false,
            cors_allowed_origins: vec!["http://127.0.0.1:5173".into()],
            storage: StorageConfig::Local { dir: storage_dir },
            max_upload_bytes: 5 * 1024 * 1024,
            kie: KieConfig {
                base_url: "http://127.0.0.1:9".into(),
            },
            // Fixed test key (32 zero bytes, base64).
            secrets_key: Some("AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=".into()),
            llm: None,
            llm_rate_limit_per_minute: 1000,
            generation_poll_interval: Duration::from_millis(50),
            auth_rate_limit_per_minute: 1000,
            trust_proxy: false,
        }
    }
}
