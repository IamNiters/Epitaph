use axum::extract::State;
use serde::Serialize;

use crate::{
    extract::Json,
    modules::catalog::{estimated_credits, resolve_options, ModelSpec, MODELS},
    state::AppState,
};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelView {
    #[serde(flatten)]
    spec: &'static ModelSpec,
    /// True when the provider serves this model. Whether the caller can pay
    /// for it is in `GET /billing/sources`.
    available: bool,
    /// Expected KIE credits with default options.
    credits_estimate: f64,
}

#[derive(Serialize)]
pub struct CatalogResponse {
    provider: &'static str,
    models: Vec<ModelView>,
}

/// `GET /api/v1/catalog/models`
pub async fn models(State(state): State<AppState>) -> Json<CatalogResponse> {
    Json(CatalogResponse {
        provider: state.ai.name(),
        models: MODELS
            .iter()
            .map(|spec| ModelView {
                spec,
                available: state.ai.supports(spec.id),
                credits_estimate: estimated_credits(
                    spec.id,
                    &resolve_options(spec, None).unwrap_or_default(),
                ),
            })
            .collect(),
    })
}
