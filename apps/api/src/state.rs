use std::sync::Arc;

use crate::adapters::postgres::Databases;
use crate::config::Config;

/// État partagé entre les handlers.
#[derive(Clone)]
pub struct AppState {
    pub config: Arc<Config>,
    pub db: Databases,
}

impl AppState {
    pub fn new(config: Config, db: Databases) -> Self {
        Self {
            config: Arc::new(config),
            db,
        }
    }
}
