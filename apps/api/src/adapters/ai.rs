use async_trait::async_trait;
use uuid::Uuid;

/// What the API hands to an AI provider adapter.
#[allow(dead_code)] // fields are read by real provider adapters, none exist yet
pub struct GenerationRequest {
    pub job_id: Uuid,
    pub kind: String,
    pub model: String,
    pub prompt: String,
}

/// Server-side boundary to AI providers. Provider keys stay on the server;
/// the frontend only ever talks to `/api/v1/generations`.
#[async_trait]
pub trait GenerationProvider: Send + Sync {
    /// Identifier exposed in the catalog, or `None` when nothing is configured.
    fn name(&self) -> Option<&'static str>;

    fn is_configured(&self) -> bool {
        self.name().is_some()
    }

    async fn submit(&self, request: GenerationRequest) -> anyhow::Result<()>;
}

/// Default adapter: no provider configured. The API reports generation as
/// unavailable instead of simulating results.
pub struct NoProvider;

#[async_trait]
impl GenerationProvider for NoProvider {
    fn name(&self) -> Option<&'static str> {
        None
    }

    async fn submit(&self, _request: GenerationRequest) -> anyhow::Result<()> {
        anyhow::bail!("no AI provider is configured")
    }
}
