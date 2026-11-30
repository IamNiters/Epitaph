use epitaph_api::adapters::postgres;
use epitaph_api::config::{Config, LogFormat, MigrationConfig};
use tokio::net::TcpListener;
use tracing_subscriber::EnvFilter;

const USAGE: &str = "usage : epitaph-api [serve | migrate]";

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Un fichier `.env` est facultatif : en production, les variables viennent
    // de l'environnement du service.
    let _ = dotenvy::dotenv();

    let args: Vec<String> = std::env::args().skip(1).collect();
    match args
        .iter()
        .map(String::as_str)
        .collect::<Vec<_>>()
        .as_slice()
    {
        [] | ["serve"] => serve().await,
        ["migrate"] => migrate().await,
        _ => {
            eprintln!("{USAGE}");
            std::process::exit(2);
        }
    }
}

async fn serve() -> Result<(), Box<dyn std::error::Error>> {
    let config = Config::from_env()?;
    init_tracing(config.log_format);

    let addr = config.socket_addr();
    let env = config.env;
    let app = epitaph_api::app(config)?;
    let listener = TcpListener::bind(addr).await?;
    tracing::info!(%addr, %env, version = env!("CARGO_PKG_VERSION"), "API démarrée");

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await?;

    tracing::info!("API arrêtée");
    Ok(())
}

/// Applique les migrations de toutes les bases avec le rôle propriétaire.
/// À lancer à chaque déploiement, avant de redémarrer l'API.
async fn migrate() -> Result<(), Box<dyn std::error::Error>> {
    init_tracing(LogFormat::Pretty);
    let config = MigrationConfig::from_env()?;
    postgres::migrate(&config).await?;
    Ok(())
}

fn init_tracing(format: LogFormat) {
    let filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| EnvFilter::new("info,epitaph_api=debug,tower_http=info"));
    let builder = tracing_subscriber::fmt().with_env_filter(filter);
    match format {
        LogFormat::Json => builder.json().init(),
        LogFormat::Pretty => builder.init(),
    }
}

/// Attend Ctrl+C ou SIGTERM (arrêt systemd / Docker) pour terminer les
/// requêtes en cours avant de quitter.
async fn shutdown_signal() {
    let ctrl_c = async {
        if let Err(error) = tokio::signal::ctrl_c().await {
            tracing::error!(%error, "écoute de Ctrl+C impossible");
            std::future::pending::<()>().await;
        }
    };

    #[cfg(unix)]
    let terminate = async {
        match tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            Ok(mut signal) => {
                signal.recv().await;
            }
            Err(error) => {
                tracing::error!(%error, "écoute de SIGTERM impossible");
                std::future::pending::<()>().await;
            }
        }
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        () = ctrl_c => {},
        () = terminate => {},
    }
    tracing::info!("signal d'arrêt reçu");
}
