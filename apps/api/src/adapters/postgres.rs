//! Accès PostgreSQL : une base par application, isolation par organisation
//! assurée par la Row Level Security.
//!
//! Toute requête métier passe par [`begin_scoped`], qui ouvre une transaction
//! et y pose le contexte (`app.organization_id`, `app.user_id`). Sans ce
//! contexte, les politiques RLS ne laissent voir aucune ligne.

use std::time::Duration;

use sqlx::migrate::Migrator;
use sqlx::postgres::{PgConnectOptions, PgPool, PgPoolOptions};
use sqlx::{Postgres, Transaction};
use uuid::Uuid;

use crate::config::{DatabaseConfig, MigrationConfig, SecretUrl};

pub static CORE_MIGRATOR: Migrator = sqlx::migrate!("./migrations/core");
pub static STUDIO_MIGRATOR: Migrator = sqlx::migrate!("./migrations/studio");

/// Pools de connexions vers chaque base.
#[derive(Clone)]
pub struct Databases {
    pub core: PgPool,
    pub studio: PgPool,
}

impl Databases {
    /// Prépare les pools sans ouvrir de connexion : l'API démarre même si
    /// PostgreSQL n'est pas encore prêt, et `/ready` le signale.
    pub fn connect_lazy(config: &DatabaseConfig) -> Result<Self, sqlx::Error> {
        let pool = |url: &SecretUrl| -> Result<PgPool, sqlx::Error> {
            let options: PgConnectOptions = url.expose().parse()?;
            Ok(PgPoolOptions::new()
                .max_connections(config.max_connections)
                .acquire_timeout(Duration::from_secs(5))
                .connect_lazy_with(options.application_name("epitaph-api")))
        };
        Ok(Self {
            core: pool(&config.core_url)?,
            studio: pool(&config.studio_url)?,
        })
    }

    /// Vérifie que chaque base répond.
    pub async fn ping(&self) -> Result<(), sqlx::Error> {
        for pool in [&self.core, &self.studio] {
            sqlx::query("SELECT 1").execute(pool).await?;
        }
        Ok(())
    }
}

/// Contexte de sécurité d'une transaction.
#[derive(Debug, Clone, Copy)]
pub struct Scope {
    /// Organisation courante. `None` pour les opérations propres à
    /// l'utilisateur (par exemple lister ses organisations).
    pub organization_id: Option<Uuid>,
    pub user_id: Uuid,
}

/// Ouvre une transaction et y applique le contexte de sécurité. Le contexte
/// est local à la transaction (`set_config(..., true)`) : il ne peut pas fuir
/// vers une autre requête qui réutiliserait la connexion.
pub async fn begin_scoped(
    pool: &PgPool,
    scope: Scope,
) -> Result<Transaction<'static, Postgres>, sqlx::Error> {
    let mut tx = pool.begin().await?;
    sqlx::query(
        "SELECT set_config('app.organization_id', $1, true), \
                set_config('app.user_id', $2, true)",
    )
    .bind(
        scope
            .organization_id
            .map(|id| id.to_string())
            .unwrap_or_default(),
    )
    .bind(scope.user_id.to_string())
    .execute(&mut *tx)
    .await?;
    Ok(tx)
}

/// Applique les migrations de chaque base avec le rôle propriétaire.
pub async fn migrate(config: &MigrationConfig) -> Result<(), sqlx::Error> {
    for (name, url, migrator) in [
        ("core", &config.core_url, &CORE_MIGRATOR),
        ("studio", &config.studio_url, &STUDIO_MIGRATOR),
    ] {
        let pool = PgPoolOptions::new()
            .max_connections(1)
            .connect(url.expose())
            .await?;
        migrator.run(&pool).await?;
        pool.close().await;
        tracing::info!(database = name, "migrations appliquées");
    }
    Ok(())
}
