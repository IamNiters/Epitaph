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
    pub database: DatabaseConfig,
}

/// URL de connexion contenant un mot de passe : jamais affichée en clair,
/// y compris dans les journaux ou les messages de panique.
#[derive(Clone, PartialEq, Eq)]
pub struct SecretUrl(String);

impl SecretUrl {
    pub fn expose(&self) -> &str {
        &self.0
    }
}

impl fmt::Debug for SecretUrl {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("SecretUrl(***)")
    }
}

/// Connexions de l'API en fonctionnement (rôle `epitaph_api`), une par base.
#[derive(Debug, Clone)]
pub struct DatabaseConfig {
    pub core_url: SecretUrl,
    pub studio_url: SecretUrl,
    pub max_connections: u32,
}

/// Connexions utilisées par `epitaph-api migrate` (rôle `epitaph_owner`).
#[derive(Debug, Clone)]
pub struct MigrationConfig {
    pub core_url: SecretUrl,
    pub studio_url: SecretUrl,
}

impl MigrationConfig {
    pub fn from_env() -> Result<Self, ConfigError> {
        Self::from_lookup(|name| std::env::var(name).ok())
    }

    pub fn from_lookup(lookup: impl Fn(&str) -> Option<String>) -> Result<Self, ConfigError> {
        let get = non_empty(&lookup);
        Ok(Self {
            core_url: database_url(&get, "CORE_MIGRATION_DATABASE_URL")?,
            studio_url: database_url(&get, "STUDIO_MIGRATION_DATABASE_URL")?,
        })
    }
}

fn non_empty(lookup: &impl Fn(&str) -> Option<String>) -> impl Fn(&str) -> Option<String> {
    move |name: &str| {
        lookup(name)
            .map(|v| v.trim().to_owned())
            .filter(|v| !v.is_empty())
    }
}

fn database_url(
    get: &impl Fn(&str) -> Option<String>,
    name: &'static str,
) -> Result<SecretUrl, ConfigError> {
    let url = get(name).ok_or(ConfigError::Missing(name))?;
    if !(url.starts_with("postgres://") || url.starts_with("postgresql://")) {
        return Err(ConfigError::Invalid {
            name,
            value: "***".to_owned(),
            reason: "URL postgres:// attendue",
        });
    }
    Ok(SecretUrl(url))
}

#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum ConfigError {
    #[error("{name} invalide : {value:?} ({reason})")]
    Invalid {
        name: &'static str,
        value: String,
        reason: &'static str,
    },
    #[error("{0} est obligatoire")]
    Missing(&'static str),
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
        let get = non_empty(&lookup);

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

        let max_connections =
            match get("DATABASE_MAX_CONNECTIONS") {
                None => 10,
                Some(v) => v.parse().ok().filter(|n| (1..=200).contains(n)).ok_or(
                    ConfigError::Invalid {
                        name: "DATABASE_MAX_CONNECTIONS",
                        value: v,
                        reason: "entier entre 1 et 200 attendu",
                    },
                )?,
            };

        let database = DatabaseConfig {
            core_url: database_url(&get, "CORE_DATABASE_URL")?,
            studio_url: database_url(&get, "STUDIO_DATABASE_URL")?,
            max_connections,
        };

        Ok(Self {
            env,
            host,
            port,
            cors_allowed_origins,
            log_format,
            database,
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

    const CORE_URL: &str = "postgres://epitaph_api:secret@localhost/epitaph_core";
    const STUDIO_URL: &str = "postgres://epitaph_api:secret@localhost/epitaph_studio";

    /// Configuration minimale valide, surchargée par `vars`.
    fn config(vars: &[(&str, &str)]) -> Result<Config, ConfigError> {
        let mut map: HashMap<String, String> = HashMap::from([
            ("CORE_DATABASE_URL".to_owned(), CORE_URL.to_owned()),
            ("STUDIO_DATABASE_URL".to_owned(), STUDIO_URL.to_owned()),
        ]);
        for (k, v) in vars {
            map.insert((*k).to_owned(), (*v).to_owned());
        }
        Config::from_lookup(|name| map.get(name).cloned())
    }

    #[test]
    fn defaults_are_local_development() {
        let c = config(&[]).unwrap();
        assert_eq!(c.env, AppEnv::Development);
        assert_eq!(c.socket_addr().to_string(), "127.0.0.1:3000");
        assert_eq!(c.cors_allowed_origins, vec![DEFAULT_DEV_ORIGIN]);
        assert_eq!(c.log_format, LogFormat::Pretty);
        assert_eq!(c.database.max_connections, 10);
    }

    #[test]
    fn database_urls_are_required_and_never_printed() {
        assert_eq!(
            config(&[("CORE_DATABASE_URL", "")]).unwrap_err(),
            ConfigError::Missing("CORE_DATABASE_URL")
        );
        let err = config(&[("STUDIO_DATABASE_URL", "mysql://u:pw@h/db")]).unwrap_err();
        assert!(!err.to_string().contains("pw"));

        let c = config(&[]).unwrap();
        assert_eq!(c.database.core_url.expose(), CORE_URL);
        assert!(!format!("{c:?}").contains("secret"));
    }

    #[test]
    fn migration_config_reads_owner_urls() {
        let m = MigrationConfig::from_lookup(|name| match name {
            "CORE_MIGRATION_DATABASE_URL" => Some(CORE_URL.to_owned()),
            "STUDIO_MIGRATION_DATABASE_URL" => Some(STUDIO_URL.to_owned()),
            _ => None,
        })
        .unwrap();
        assert_eq!(m.studio_url.expose(), STUDIO_URL);
        assert!(MigrationConfig::from_lookup(|_| None).is_err());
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
        assert!(config(&[("DATABASE_MAX_CONNECTIONS", "0")]).is_err());
    }

    #[test]
    fn empty_values_fall_back_to_defaults() {
        let c = config(&[("API_PORT", ""), ("APP_ENV", "  ")]).unwrap();
        assert_eq!(c.port, 3000);
        assert_eq!(c.env, AppEnv::Development);
    }
}
