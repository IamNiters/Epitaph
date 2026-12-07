use std::collections::BTreeMap;

use axum::extract::State;
use serde::Serialize;

use crate::{
    error::AppResult,
    extract::{Json, Path},
    modules::{
        catalog::{estimated_credits, market_slug, resolve_options, ModelSpec, MODELS},
        kie_market::{MarketModel, MarketVariant},
    },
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
    resolution_credits: BTreeMap<&'static str, f64>,
    market_slug: &'static str,
    frame_inputs: usize,
    requires_reference_video: bool,
    featured: bool,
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
            .map(|spec| {
                let mut options = resolve_options(spec, None).unwrap_or_default();
                let image_count = spec.image_inputs.min;
                let credits_estimate = estimated_credits(spec.id, &options, image_count);
                let resolution_credits = spec
                    .options
                    .iter()
                    .find(|option| option.name == "resolution")
                    .and_then(|option| option.values)
                    .unwrap_or_default()
                    .iter()
                    .map(|&resolution| {
                        options.insert("resolution".into(), resolution.into());
                        (
                            resolution,
                            estimated_credits(spec.id, &options, image_count),
                        )
                    })
                    .collect();
                ModelView {
                    spec,
                    available: state.ai.supports(spec.id),
                    credits_estimate,
                    resolution_credits,
                    market_slug: market_slug(spec.id),
                    frame_inputs: spec.frame_inputs(),
                    requires_reference_video: spec.requires_reference_video(),
                    featured: spec.featured(),
                }
            })
            .collect(),
    })
}

pub async fn market(State(state): State<AppState>) -> AppResult<Json<Vec<MarketModel>>> {
    Ok(Json(state.kie_market.models().await?.as_ref().clone()))
}

pub async fn market_variants(
    State(state): State<AppState>,
    Path(slug): Path<String>,
) -> AppResult<Json<Vec<MarketVariant>>> {
    Ok(Json(
        state.kie_market.variants(&slug).await?.as_ref().clone(),
    ))
}
