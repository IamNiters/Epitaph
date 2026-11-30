use std::collections::BTreeMap;

use async_trait::async_trait;

use crate::error::AppError;

/// What the API hands to a provider adapter. `model` is one of
/// `modules::catalog::MODELS`; options are already validated.
pub struct GenerationRequest {
    pub model: String,
    pub prompt: String,
    pub options: BTreeMap<String, String>,
}

pub enum TaskState {
    Pending,
    Succeeded { urls: Vec<String> },
    Failed { reason: String },
}

#[derive(Debug, thiserror::Error)]
pub enum ProviderError {
    /// Input or content refused by the provider.
    #[error("{0}")]
    Rejected(String),
    #[error("the AI provider account has insufficient credits")]
    InsufficientCredits,
    #[error("the AI provider is rate limiting requests")]
    RateLimited,
    /// The task id is unknown to the provider.
    #[error("task not found at provider")]
    NotFound,
    #[error("{0}")]
    Unavailable(String),
}

impl From<ProviderError> for AppError {
    fn from(e: ProviderError) -> Self {
        match e {
            ProviderError::Rejected(msg) => {
                AppError::Validation(format!("provider rejected the request: {msg}"))
            }
            ProviderError::InsufficientCredits => AppError::Provider {
                code: "provider_insufficient_credits",
                message: e.to_string(),
            },
            ProviderError::RateLimited => AppError::RateLimited {
                retry_after_secs: 10,
            },
            ProviderError::NotFound | ProviderError::Unavailable(_) => AppError::Provider {
                code: "provider_error",
                message: format!("AI provider error: {e}"),
            },
        }
    }
}

/// Server-side boundary to AI providers. Provider keys stay on the server;
/// the frontend only talks to `/api/v1/generations`.
#[async_trait]
pub trait GenerationProvider: Send + Sync {
    /// Identifier exposed in the catalog, or `None` when nothing is configured.
    fn name(&self) -> Option<&'static str>;

    fn supports(&self, model_id: &str) -> bool;

    /// Starts a task and returns the provider's task id.
    async fn submit(&self, request: &GenerationRequest) -> Result<String, ProviderError>;

    async fn status(&self, task_id: &str) -> Result<TaskState, ProviderError>;
}

/// Default adapter when no provider is configured: generation is reported
/// as unavailable instead of simulated.
pub struct NoProvider;

#[async_trait]
impl GenerationProvider for NoProvider {
    fn name(&self) -> Option<&'static str> {
        None
    }

    fn supports(&self, _model_id: &str) -> bool {
        false
    }

    async fn submit(&self, _request: &GenerationRequest) -> Result<String, ProviderError> {
        Err(ProviderError::Unavailable(
            "no AI provider is configured".into(),
        ))
    }

    async fn status(&self, _task_id: &str) -> Result<TaskState, ProviderError> {
        Err(ProviderError::Unavailable(
            "no AI provider is configured".into(),
        ))
    }
}
