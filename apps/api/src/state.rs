use std::sync::Arc;

use crate::config::Config;

/// État partagé entre les handlers. Les futurs adaptateurs (PostgreSQL,
/// stockage objet, fournisseurs IA) y seront ajoutés lorsqu'ils existeront.
#[derive(Clone)]
pub struct AppState {
    pub config: Arc<Config>,
}

impl AppState {
    pub fn new(config: Config) -> Self {
        Self {
            config: Arc::new(config),
        }
    }
}
