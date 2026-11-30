use axum::{extract::State, Json};
use serde_json::{json, Value};

use crate::state::AppState;

/// `GET /api/v1/catalog/models` — model categories the platform is designed
/// around. `available` reflects whether a provider is actually configured;
/// nothing is reported as available when it is not.
pub async fn models(State(state): State<AppState>) -> Json<Value> {
    let provider = state.ai.name();
    let available = provider.is_some();
    Json(json!({
        "provider": provider,
        "categories": [
            {
                "id": "image",
                "label": "Image generation",
                "description": "Create images from a text prompt.",
                "available": available,
            },
            {
                "id": "video",
                "label": "Video generation",
                "description": "Create short clips or animate still images.",
                "available": available,
            },
            {
                "id": "upscale",
                "label": "Enhancement",
                "description": "Upscale and enhance existing images.",
                "available": available,
            }
        ]
    }))
}
