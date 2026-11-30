//! Configuration de l'API, lue depuis les variables d'environnement.
//!
//! Toutes les valeurs ont un défaut sûr pour le développement local, sauf en
//! production où les origines CORS doivent être déclarées explicitement.

use std::fmt;
use std::net::{IpAddr, Ipv4Addr, SocketAddr};

use axum::http::HeaderValue;

/// Environnement d'exécution (`APP_ENV`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AppEnv {
    Development,
    Test,
    Production,
}

impl AppEnv {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Development => "development",
            Self::Test => "test",
            Self::Production => "production",
        }
    }

    pub fn is_production(self) -> bool {
        self == Self::Production
    }
}

impl fmt::Display for AppEnv {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

/// Format des journaux (`LOG_FORMAT`) : lisible en local, JSON en production.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LogFormat {
    Pretty,
    Json,
}

#[derive(Debug, Clone)]
pub struct Config {
    pub env: AppEnv,
    pub host: IpAddr,
    pub port: u16,
    /// Origines autorisées à appeler l'API depuis un navigateur.
    pub cors_allowed_origins: Vec<HeaderValue>,
    pub log_format: LogFormat,
}

#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum ConfigError {
    #[error("{name} invalide : {value:?} ({reason})")]
    Invalid {
        name: &'static str,
        value: String,
        reason: &'static str,
    },
    #[error("{0} est obligatoire en production")]
    MissingInProduction(&'static str),
}

/// Origine du serveur de développement Vite, autorisée par défaut hors production.
const DEFAULT_DEV_ORIGIN: &str = "http://localhost:5173";

impl Config {
    /// Lit la configuration depuis l'environnement du processus.
    pub fn from_env() -> Result<Self, ConfigError> {
        Self::from_lookup(|name| std::env::var(name).ok())
    }

    /// Construit la configuration à partir d'une fonction de lecture des
    /// variables, ce qui permet de la tester sans toucher à l'environnement.
    pub fn from_lookup(lookup: impl Fn(&str) -> Option<String>) -> Result<Self, ConfigError> {
        let get = |name: &str| {
            lookup(name)
                .map(|v| v.trim().to_owned())
                .filter(|v| !v.is_empty())
        };

        let env = match get("APP_ENV").as_deref() {
            None | Some("development") => AppEnv::Development,
            Some("test") => AppEnv::Test,
            Some("production") => AppEnv::Production,
            Some(other) => {
                return Err(ConfigError::Invalid {
                    name: "APP_ENV",
                    value: other.to_owned(),
                    reason: "valeurs acceptées : development, test, production",
                });
            }
        };

        let host = match get("API_HOST") {
            None => IpAddr::V4(Ipv4Addr::LOCALHOST),
            Some(v) => v.parse().map_err(|_| ConfigError::Invalid {
                name: "API_HOST",
                value: v,
                reason: "adresse IP attendue",
            })?,
        };

        let port = match get("API_PORT") {
            None => 3000,
            Some(v) => v.parse().map_err(|_| ConfigError::Invalid {
                name: "API_PORT",
                value: v,
                reason: "port entre 0 et 65535 attendu",
            })?,
        };

        let cors_allowed_origins = match get("CORS_ALLOWED_ORIGINS") {
            Some(list) => parse_origins(&list)?,
            None if env.is_production() => {
                return Err(ConfigError::MissingInProduction("CORS_ALLOWED_ORIGINS"));
            }
            None => vec![HeaderValue::from_static(DEFAULT_DEV_ORIGIN)],
        };

        let log_format = match get("LOG_FORMAT").as_deref() {
            None if env.is_production() => LogFormat::Json,
            None | Some("pretty") => LogFormat::Pretty,
            Some("json") => LogFormat::Json,
            Some(other) => {
                return Err(ConfigError::Invalid {
                    name: "LOG_FORMAT",
                    value: other.to_owned(),
                    reason: "valeurs acceptées : pretty, json",
                });
            }
        };

        Ok(Self {
            env,
            host,
            port,
            cors_allowed_origins,
            log_format,
        })
    }

    pub fn socket_addr(&self) -> SocketAddr {
        SocketAddr::new(self.host, self.port)
    }
}

fn parse_origins(list: &str) -> Result<Vec<HeaderValue>, ConfigError> {
    list.split(',')
        .map(str::trim)
        .filter(|o| !o.is_empty())
        .map(|origin| {
            let invalid = |reason| ConfigError::Invalid {
                name: "CORS_ALLOWED_ORIGINS",
                value: origin.to_owned(),
                reason,
            };
            if origin == "*" {
                return Err(invalid("le joker * est refusé, lister les origines"));
            }
            if !(origin.starts_with("http://") || origin.starts_with("https://"))
                || origin.ends_with('/')
            {
                return Err(invalid(
                    "origine attendue sous la forme https://domaine[:port]",
                ));
            }
            HeaderValue::from_str(origin).map_err(|_| invalid("caractères non valides"))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn config(vars: &[(&str, &str)]) -> Result<Config, ConfigError> {
        let map: HashMap<String, String> = vars
            .iter()
            .map(|(k, v)| ((*k).to_owned(), (*v).to_owned()))
            .collect();
        Config::from_lookup(|name| map.get(name).cloned())
    }

    #[test]
    fn defaults_are_local_development() {
        let c = config(&[]).unwrap();
        assert_eq!(c.env, AppEnv::Development);
        assert_eq!(c.socket_addr().to_string(), "127.0.0.1:3000");
        assert_eq!(c.cors_allowed_origins, vec![DEFAULT_DEV_ORIGIN]);
        assert_eq!(c.log_format, LogFormat::Pretty);
    }

    #[test]
    fn production_requires_explicit_cors_origins() {
        assert_eq!(
            config(&[("APP_ENV", "production")]).unwrap_err(),
            ConfigError::MissingInProduction("CORS_ALLOWED_ORIGINS")
        );
        let c = config(&[
            ("APP_ENV", "production"),
            (
                "CORS_ALLOWED_ORIGINS",
                "https://epitaph.example, https://app.epitaph.example",
            ),
        ])
        .unwrap();
        assert_eq!(c.cors_allowed_origins.len(), 2);
        assert_eq!(c.log_format, LogFormat::Json);
    }

    #[test]
    fn rejects_invalid_values() {
        assert!(config(&[("APP_ENV", "staging")]).is_err());
        assert!(config(&[("API_PORT", "70000")]).is_err());
        assert!(config(&[("API_HOST", "localhost")]).is_err());
        assert!(config(&[("CORS_ALLOWED_ORIGINS", "*")]).is_err());
        assert!(config(&[("CORS_ALLOWED_ORIGINS", "epitaph.example")]).is_err());
        assert!(config(&[("LOG_FORMAT", "xml")]).is_err());
    }

    #[test]
    fn empty_values_fall_back_to_defaults() {
        let c = config(&[("API_PORT", ""), ("APP_ENV", "  ")]).unwrap();
        assert_eq!(c.port, 3000);
        assert_eq!(c.env, AppEnv::Development);
    }
}
