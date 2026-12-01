//! Models the platform exposes. The frontend only ever sends one of these
//! ids; provider adapters translate them into provider-specific requests.

use std::collections::BTreeMap;

use serde::Serialize;
use serde_json::Value;

use crate::error::{AppError, AppResult};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OptionSpec {
    pub name: &'static str,
    /// Allowed values; `None` means free text (validated as a URL).
    pub values: Option<&'static [&'static str]>,
    pub default: Option<&'static str>,
    pub required: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelSpec {
    pub id: &'static str,
    pub kind: &'static str,
    pub label: &'static str,
    pub description: &'static str,
    pub prompt_required: bool,
    pub options: &'static [OptionSpec],
}

const FLUX_OPTIONS: &[OptionSpec] = &[
    OptionSpec {
        name: "aspectRatio",
        values: Some(&["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"]),
        default: Some("16:9"),
        required: false,
    },
    OptionSpec {
        name: "outputFormat",
        values: Some(&["jpeg", "png"]),
        default: Some("jpeg"),
        required: false,
    },
];

const VEO_OPTIONS: &[OptionSpec] = &[
    OptionSpec {
        name: "aspectRatio",
        values: Some(&["16:9", "9:16"]),
        default: Some("16:9"),
        required: false,
    },
    OptionSpec {
        name: "duration",
        values: Some(&["4", "6", "8"]),
        default: Some("8"),
        required: false,
    },
    OptionSpec {
        name: "resolution",
        values: Some(&["720p", "1080p"]),
        default: Some("720p"),
        required: false,
    },
];

pub const MODELS: &[ModelSpec] = &[
    ModelSpec {
        id: "flux-kontext-pro",
        kind: "image",
        label: "Flux Kontext Pro",
        description: "Fast, high-quality image generation.",
        prompt_required: true,
        options: FLUX_OPTIONS,
    },
    ModelSpec {
        id: "flux-kontext-max",
        kind: "image",
        label: "Flux Kontext Max",
        description: "Highest-quality Flux Kontext tier for detailed scenes.",
        prompt_required: true,
        options: FLUX_OPTIONS,
    },
    ModelSpec {
        id: "gpt-4o-image",
        kind: "image",
        label: "GPT-4o Image",
        description: "Strong prompt understanding and text rendering.",
        prompt_required: true,
        options: &[OptionSpec {
            name: "aspectRatio",
            values: Some(&["1:1", "3:2", "2:3"]),
            default: Some("1:1"),
            required: false,
        }],
    },
    ModelSpec {
        id: "veo3-fast",
        kind: "video",
        label: "Veo 3 Fast",
        description: "Text-to-video, faster and cheaper tier.",
        prompt_required: true,
        options: VEO_OPTIONS,
    },
    ModelSpec {
        id: "veo3-quality",
        kind: "video",
        label: "Veo 3 Quality",
        description: "Text-to-video, highest quality tier.",
        prompt_required: true,
        options: VEO_OPTIONS,
    },
    ModelSpec {
        id: "image-upscale",
        kind: "upscale",
        label: "Image Upscale",
        description: "Upscale an image from a public URL (max 20 MB).",
        prompt_required: false,
        options: &[
            OptionSpec {
                name: "imageUrl",
                values: None,
                default: None,
                required: true,
            },
            OptionSpec {
                name: "upscaleFactor",
                values: Some(&["2", "4", "8"]),
                default: Some("2"),
                required: false,
            },
        ],
    },
];

/// KIE credits a generation is expected to cost (https://kie.ai/pricing,
/// 1 credit ≈ $0.005). Used to check budgets before submitting; the actual
/// charge reported by KIE (`creditsConsumed`) replaces it once the job ends.
/// Upscaling is billed on output pixels, unknown in advance: the estimate
/// assumes the larger tier for each factor.
pub fn estimated_credits(model_id: &str, options: &BTreeMap<String, String>) -> f64 {
    let opt = |k: &str| options.get(k).map(String::as_str).unwrap_or("");
    match model_id {
        "flux-kontext-pro" => 5.0,
        "flux-kontext-max" => 10.0,
        "gpt-4o-image" => 6.0,
        "veo3-fast" => match opt("resolution") {
            "1080p" => 65.0,
            _ => 60.0,
        },
        "veo3-quality" => match opt("resolution") {
            "1080p" => 255.0,
            _ => 250.0,
        },
        "image-upscale" => match opt("upscaleFactor") {
            "2" => 4.0,
            _ => 12.0,
        },
        _ => 0.0,
    }
}

pub fn find(id: &str) -> Option<&'static ModelSpec> {
    MODELS.iter().find(|m| m.id == id)
}

/// Validates user options against the model spec and fills in defaults.
/// Unknown options are rejected so typos surface immediately.
pub fn resolve_options(
    model: &ModelSpec,
    raw: Option<&serde_json::Map<String, Value>>,
) -> AppResult<BTreeMap<String, String>> {
    let empty = serde_json::Map::new();
    let raw = raw.unwrap_or(&empty);

    if let Some(unknown) = raw
        .keys()
        .find(|k| !model.options.iter().any(|o| o.name == k.as_str()))
    {
        return Err(AppError::Validation(format!(
            "unknown option '{unknown}' for model '{}'",
            model.id
        )));
    }

    let mut resolved = BTreeMap::new();
    for spec in model.options {
        let value = match raw.get(spec.name) {
            Some(Value::String(s)) => Some(s.trim().to_owned()),
            Some(Value::Number(n)) => Some(n.to_string()),
            Some(Value::Null) | None => None,
            Some(_) => {
                return Err(AppError::Validation(format!(
                    "option '{}' must be a string",
                    spec.name
                )))
            }
        };
        let value = match (value, spec.default) {
            (Some(v), _) if !v.is_empty() => v,
            (_, Some(default)) => default.to_owned(),
            _ if spec.required => {
                return Err(AppError::Validation(format!(
                    "option '{}' is required for model '{}'",
                    spec.name, model.id
                )))
            }
            _ => continue,
        };
        match spec.values {
            Some(allowed) if !allowed.contains(&value.as_str()) => {
                return Err(AppError::Validation(format!(
                    "option '{}' must be one of: {}",
                    spec.name,
                    allowed.join(", ")
                )))
            }
            None => {
                let ok = url::Url::parse(&value)
                    .is_ok_and(|u| matches!(u.scheme(), "http" | "https") && u.host().is_some());
                if !ok || value.len() > 2000 {
                    return Err(AppError::Validation(format!(
                        "option '{}' must be a public http(s) URL",
                        spec.name
                    )));
                }
            }
            _ => {}
        }
        resolved.insert(spec.name.to_owned(), value);
    }
    Ok(resolved)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn opts(v: Value) -> serde_json::Map<String, Value> {
        v.as_object().unwrap().clone()
    }

    #[test]
    fn defaults_and_validation() {
        let flux = find("flux-kontext-pro").unwrap();
        let r = resolve_options(flux, None).unwrap();
        assert_eq!(r["aspectRatio"], "16:9");
        assert!(resolve_options(flux, Some(&opts(json!({"aspectRatio": "2:1"})))).is_err());
        assert!(resolve_options(flux, Some(&opts(json!({"seed": "1"})))).is_err());

        let up = find("image-upscale").unwrap();
        assert!(resolve_options(up, None).is_err());
        assert!(
            resolve_options(up, Some(&opts(json!({"imageUrl": "file:///etc/passwd"})))).is_err()
        );
        let r =
            resolve_options(up, Some(&opts(json!({"imageUrl": "https://x.io/a.png"})))).unwrap();
        assert_eq!(r["upscaleFactor"], "2");
    }
}
