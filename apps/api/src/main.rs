use epitaph_api::config::{Config, LogFormat};
use tokio::net::TcpListener;
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Un fichier `.env` est facultatif : en production, les variables viennent
    // de l'environnement du service.
    let _ = dotenvy::dotenv();

    let config = Config::from_env()?;
    init_tracing(config.log_format);

    let addr = config.socket_addr();
    let env = config.env;
    let listener = TcpListener::bind(addr).await?;
    tracing::info!(%addr, %env, version = env!("CARGO_PKG_VERSION"), "API démarrée");

    axum::serve(listener, epitaph_api::app(config))
        .with_graceful_shutdown(shutdown_signal())
        .await?;

    tracing::info!("API arrêtée");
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
