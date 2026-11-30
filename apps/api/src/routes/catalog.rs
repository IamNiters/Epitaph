use axum::extract::State;
use serde::Serialize;

use crate::{
    extract::Json,
    modules::catalog::{ModelSpec, MODELS},
    state::AppState,
};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelView {
    #[serde(flatten)]
    spec: &'static ModelSpec,
    /// True only when a configured provider actually serves this model.
    available: bool,
}

#[derive(Serialize)]
pub struct CatalogResponse {
    provider: Option<&'static str>,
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
                available: state.ai.name().is_some() && state.ai.supports(spec.id),
            })
            .collect(),
    })
}
