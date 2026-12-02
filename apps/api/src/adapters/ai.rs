use std::collections::BTreeMap;

use async_trait::async_trait;

use crate::error::AppError;

/// What the API hands to a provider adapter. `model` is one of
/// `modules::catalog::MODELS`; options are already validated.
pub struct GenerationRequest {
    pub model: String,
    pub prompt: String,
    pub options: BTreeMap<String, String>,
    /// Temporary public URLs of the input images (see `modules::media_links`).
    pub image_urls: Vec<String>,
    pub reference_video_url: Option<String>,
}

pub enum TaskState {
    Pending,
    /// `credits`: what the provider actually charged, when it reports it.
    Succeeded {
        urls: Vec<String>,
        credits: Option<f64>,
    },
    Failed {
        reason: String,
    },
}

#[derive(Debug, thiserror::Error)]
pub enum ProviderError {
    /// Input or content refused by the provider.
    #[error("{0}")]
    Rejected(String),
    #[error("the AI provider account has insufficient credits")]
    InsufficientCredits,
    /// The API key was refused by the provider.
    #[error("the provider API key is invalid")]
    InvalidKey,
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
                message: "le compte KIE n'a plus assez de crédits".into(),
            },
            ProviderError::InvalidKey => AppError::Provider {
                code: "provider_invalid_key",
                message: "la clé API KIE est refusée par KIE (vérifiez-la ou remplacez-la)".into(),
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

/// Server-side boundary to AI providers. API keys belong to users, classes
/// or organizations (see `modules::billing`) and are passed per call; they
/// never reach the frontend.
#[async_trait]
pub trait GenerationProvider: Send + Sync {
    /// Identifier stored on jobs and keys (e.g. "kie").
    fn name(&self) -> &'static str;

    fn supports(&self, model_id: &str) -> bool;

    /// Starts a task and returns the provider's task id.
    async fn submit(
        &self,
        api_key: &str,
        request: &GenerationRequest,
    ) -> Result<String, ProviderError>;

    async fn status(&self, api_key: &str, task_id: &str) -> Result<TaskState, ProviderError>;

    /// Remaining credits on the account; also validates the key.
    async fn balance(&self, api_key: &str) -> Result<f64, ProviderError>;
}
