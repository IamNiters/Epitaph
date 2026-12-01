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
    /// How many input images (from the user's media) the model takes.
    pub image_inputs: ImageInputs,
}

#[derive(Debug, Serialize, Clone, Copy)]
pub struct ImageInputs {
    pub min: usize,
    pub max: usize,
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

const KLING_DURATION: OptionSpec = OptionSpec {
    name: "duration",
    values: Some(&["5", "10"]),
    default: Some("5"),
    required: false,
};

const KLING_SOUND: OptionSpec = OptionSpec {
    name: "sound",
    values: Some(&["false", "true"]),
    default: Some("false"),
    required: false,
};

pub const MODELS: &[ModelSpec] = &[
    ModelSpec {
        id: "flux-kontext-pro",
        kind: "image",
        label: "Flux Kontext Pro",
        description: "Images rapides et soignées ; avec une image d’entrée, la retouche selon le prompt.",
        prompt_required: true,
        image_inputs: ImageInputs { min: 0, max: 1 },
        options: FLUX_OPTIONS,
    },
    ModelSpec {
        id: "flux-kontext-max",
        kind: "image",
        label: "Flux Kontext Max",
        description: "Flux Kontext le plus fin, pour les scènes détaillées ; accepte une image d’entrée.",
        prompt_required: true,
        image_inputs: ImageInputs { min: 0, max: 1 },
        options: FLUX_OPTIONS,
    },
    ModelSpec {
        id: "gpt-4o-image",
        kind: "image",
        label: "GPT-4o Image",
        description: "Très bonne compréhension du prompt et du texte dans l’image ; jusqu’à 5 images de référence.",
        prompt_required: true,
        image_inputs: ImageInputs { min: 0, max: 5 },
        options: &[OptionSpec {
            name: "aspectRatio",
            values: Some(&["1:1", "3:2", "2:3"]),
            default: Some("1:1"),
            required: false,
        }],
    },
    ModelSpec {
        id: "nano-banana-2",
        kind: "image",
        label: "Nano Banana 2",
        description: "Crée des images jusqu’en 4K à partir d’un prompt et de dix images de référence au maximum.",
        prompt_required: true,
        image_inputs: ImageInputs { min: 0, max: 10 },
        options: &[
            OptionSpec {
                name: "aspectRatio",
                values: Some(&["auto", "1:1", "2:3", "3:2", "1:4", "4:1", "3:4", "4:3", "4:5", "5:4", "1:8", "8:1", "9:16", "16:9", "21:9"]),
                default: Some("auto"),
                required: false,
            },
            OptionSpec {
                name: "resolution",
                values: Some(&["1K", "2K", "4K"]),
                default: Some("1K"),
                required: false,
            },
            OptionSpec {
                name: "outputFormat",
                values: Some(&["jpg", "png"]),
                default: Some("jpg"),
                required: false,
            },
        ],
    },
    ModelSpec {
        id: "veo3-fast",
        kind: "video",
        label: "Veo 3 Fast",
        description: "Vidéo depuis le texte, ou depuis 1 ou 2 images (première et dernière image) ; version rapide.",
        prompt_required: true,
        image_inputs: ImageInputs { min: 0, max: 2 },
        options: VEO_OPTIONS,
    },
    ModelSpec {
        id: "veo3-quality",
        kind: "video",
        label: "Veo 3 Quality",
        description: "Vidéo depuis le texte, ou depuis 1 ou 2 images (première et dernière image) ; qualité maximale.",
        prompt_required: true,
        image_inputs: ImageInputs { min: 0, max: 2 },
        options: VEO_OPTIONS,
    },
    ModelSpec {
        id: "kling-2.6/text-to-video",
        kind: "video",
        label: "Kling 2.6 · Texte vers vidéo",
        description: "Crée une vidéo de 5 ou 10 secondes à partir d’un prompt, avec audio en option.",
        prompt_required: true,
        image_inputs: ImageInputs { min: 0, max: 0 },
        options: &[
            OptionSpec {
                name: "aspectRatio",
                values: Some(&["16:9", "9:16", "1:1"]),
                default: Some("16:9"),
                required: false,
            },
            KLING_DURATION,
            KLING_SOUND,
        ],
    },
    ModelSpec {
        id: "kling-2.6/image-to-video",
        kind: "video",
        label: "Kling 2.6 · Image vers vidéo",
        description: "Anime une image de départ selon un prompt, avec audio en option.",
        prompt_required: true,
        image_inputs: ImageInputs { min: 1, max: 1 },
        options: &[KLING_DURATION, KLING_SOUND],
    },
    ModelSpec {
        id: "image-upscale",
        kind: "upscale",
        label: "Image Upscale",
        description: "Agrandit une de vos images (JPEG, PNG ou WebP, 10 Mo max).",
        prompt_required: false,
        image_inputs: ImageInputs { min: 1, max: 1 },
        options: &[OptionSpec {
            name: "upscaleFactor",
            values: Some(&["2", "4", "8"]),
            default: Some("2"),
            required: false,
        }],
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
        "nano-banana-2" => match opt("resolution") {
            "4K" => 18.0,
            "2K" => 12.0,
            _ => 8.0,
        },
        "veo3-fast" => match opt("resolution") {
            "1080p" => 65.0,
            _ => 60.0,
        },
        "veo3-quality" => match opt("resolution") {
            "1080p" => 255.0,
            _ => 250.0,
        },
        "kling-2.6/text-to-video" | "kling-2.6/image-to-video" => {
            let duration_factor = if opt("duration") == "10" { 2.0 } else { 1.0 };
            let audio_factor = if opt("sound") == "true" { 2.0 } else { 1.0 };
            63.0 * duration_factor * audio_factor
        }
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
        assert_eq!(resolve_options(up, None).unwrap()["upscaleFactor"], "2");
        assert!(
            resolve_options(up, Some(&opts(json!({"imageUrl": "https://x.io/a.png"})))).is_err(),
            "images come from input media, not free URLs"
        );
    }
}
