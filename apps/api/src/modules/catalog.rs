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

impl ModelSpec {
    pub fn frame_inputs(&self) -> usize {
        match self.id {
            "veo3-fast" | "veo3-quality" | "happywan/video" => 2,
            "kling-2.6/image-to-video" => 1,
            _ => 0,
        }
    }

    /// Highlighted first in the GraphLabs model catalog.
    pub fn featured(&self) -> bool {
        matches!(self.id, "happywan/video" | "happywan/video-reference")
    }

    pub fn requires_reference_video(&self) -> bool {
        self.id == "kling-2.6/motion-control"
    }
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

const HAPPYWAN_RESOLUTION: OptionSpec = choice("resolution", &["480P", "720P", "1080P"], "720P");
const HAPPYWAN_DURATION: OptionSpec = choice("duration", &["5", "10", "15", "20", "30"], "5");
const HAPPYWAN_SOUND: OptionSpec = choice("sound", &["true", "false"], "true");
const HAPPYWAN_RATIOS: &[&str] = &["adaptive", "16:9", "9:16", "1:1", "4:3", "3:4", "21:9"];

const fn choice(
    name: &'static str,
    values: &'static [&'static str],
    default: &'static str,
) -> OptionSpec {
    OptionSpec {
        name,
        values: Some(values),
        default: Some(default),
        required: false,
    }
}

const fn image(
    id: &'static str,
    label: &'static str,
    description: &'static str,
    min: usize,
    max: usize,
    options: &'static [OptionSpec],
) -> ModelSpec {
    ModelSpec {
        id,
        label,
        description,
        kind: "image",
        prompt_required: true,
        image_inputs: ImageInputs { min, max },
        options,
    }
}

const RESOLUTION_4K: OptionSpec = choice("resolution", &["1K", "2K", "4K"], "1K");
const FORMAT_PNG_JPEG: OptionSpec = choice("outputFormat", &["png", "jpeg"], "png");
const NANO_ASPECT_RATIO: OptionSpec = choice(
    "aspectRatio",
    &[
        "auto", "1:1", "2:3", "3:2", "1:4", "4:1", "3:4", "4:3", "4:5", "5:4", "1:8", "8:1",
        "9:16", "16:9", "21:9",
    ],
    "auto",
);
const NANO_OPTIONS: &[OptionSpec] = &[
    NANO_ASPECT_RATIO,
    RESOLUTION_4K,
    choice("outputFormat", &["jpg", "png"], "jpg"),
];
const GPT_IMAGE_2_OPTIONS: &[OptionSpec] = &[
    choice(
        "aspectRatio",
        &[
            "auto", "1:1", "3:2", "2:3", "4:3", "3:4", "16:9", "9:16", "2:1", "1:2", "3:1", "1:3",
            "21:9", "9:21", "5:4", "4:5",
        ],
        "auto",
    ),
    RESOLUTION_4K,
    choice("background", &["opaque", "transparent", "auto"], "opaque"),
];
const SEEDREAM_RATIOS: &[&str] = &["1:1", "4:3", "3:4", "16:9", "9:16", "2:3", "3:2", "21:9"];
const SEEDREAM_55_RESOLUTION: OptionSpec = choice("resolution", &["1K", "1.5K", "2K", "3K"], "2K");
const SEEDREAM_55_BACKGROUND: OptionSpec =
    choice("background", &["auto", "transparent", "opaque"], "auto");
const SEEDREAM_FLASH_OPTIONS: &[OptionSpec] = &[
    choice("aspectRatio", SEEDREAM_RATIOS, "1:1"),
    choice("resolution", &["1K", "1.5K", "2K"], "1K"),
    choice("outputFormat", &["jpeg", "png"], "jpeg"),
];
const MINIMAX_OPTIONS: &[OptionSpec] = &[
    choice(
        "aspectRatio",
        &[
            "auto", "1:1", "5:4", "4:3", "3:2", "16:9", "21:9", "4:5", "3:4", "2:3", "9:16",
        ],
        "auto",
    ),
    choice("resolution", &["1K", "2K", "4K"], "2K"),
    FORMAT_PNG_JPEG,
];
const FLUX_3_OPTIONS: &[OptionSpec] = &[
    choice(
        "aspectRatio",
        &[
            "1:1", "4:3", "3:4", "3:2", "2:3", "16:9", "9:16", "21:9", "9:21", "auto",
        ],
        "1:1",
    ),
    RESOLUTION_4K,
    choice("outputFormat", &["png", "jpeg", "webp"], "png"),
];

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
        options: NANO_OPTIONS,
    },
    image("nano-banana-2-1", "Nano Banana 2.1", "Création et retouche jusqu’en 4K, avec jusqu’à dix références.", 0, 10, NANO_OPTIONS),
    image(
        "nano-banana-3",
        "Nano Banana 3",
        "Crée ou retouche des images jusqu’en 8K, avec jusqu’à 14 images de référence.",
        0,
        14,
        &[
            NANO_ASPECT_RATIO,
            choice("resolution", &["1K", "2K", "4K", "8K"], "1K"),
        ],
    ),
    image("gpt-image-2-text-to-image", "GPT Image 2 · Création", "Image jusqu’en 4K avec texte lisible et fond transparent en option.", 0, 0, GPT_IMAGE_2_OPTIONS),
    image("gpt-image-2-image-to-image", "GPT Image 2 · Retouche", "Retouche guidée par un prompt et une à seize images.", 1, 16, GPT_IMAGE_2_OPTIONS),
    image("gpt-image-2-6/flare-text-to-image", "GPT Image 2.6 Flare · Création", "Génère rapidement des images jusqu’en 4K à partir d’un prompt.", 0, 0, GPT_IMAGE_2_OPTIONS),
    image("gpt-image-2-6/flare-image-to-image", "GPT Image 2.6 Flare · Retouche", "Retouche rapidement une à seize images de référence.", 1, 16, GPT_IMAGE_2_OPTIONS),
    image("gpt-image-2-6/sunburst-text-to-image", "GPT Image 2.6 Sunburst · Création", "Génère des images détaillées jusqu’en 4K à partir d’un prompt.", 0, 0, GPT_IMAGE_2_OPTIONS),
    image("gpt-image-2-6/sunburst-image-to-image", "GPT Image 2.6 Sunburst · Retouche", "Retouche une à seize images en privilégiant la cohérence avec les références.", 1, 16, GPT_IMAGE_2_OPTIONS),
    image("seedream/5-5-text-to-image", "Seedream 5.5 · Création", "Crée des illustrations et des visuels jusqu’en 3K.", 0, 0, &[
        choice("aspectRatio", SEEDREAM_RATIOS, "1:1"), SEEDREAM_55_RESOLUTION,
        FORMAT_PNG_JPEG, SEEDREAM_55_BACKGROUND,
    ]),
    image("seedream/5-5-image-to-image", "Seedream 5.5 · Retouche", "Retouche et compose jusqu’à dix images de référence.", 1, 10, &[
        choice("aspectRatio", &["auto", "1:1", "4:3", "3:4", "16:9", "9:16", "2:3", "3:2", "21:9"], "auto"),
        SEEDREAM_55_RESOLUTION, FORMAT_PNG_JPEG, SEEDREAM_55_BACKGROUND,
    ]),
    image("seedream/5-flash-text-to-image", "Seedream 5.0 Flash · Création", "Génération d’images jusqu’en 2K, au même tarif par image.", 0, 0, SEEDREAM_FLASH_OPTIONS),
    image("seedream/5-flash-image-to-image", "Seedream 5.0 Flash · Retouche", "Retouche jusqu’en 2K avec une à dix images de référence.", 1, 10, SEEDREAM_FLASH_OPTIONS),
    image("minimax-h3/text-to-image", "MiniMax H3 Image · Création", "Crée des images jusqu’en 4K, avec un choix de formats portrait et paysage.", 0, 0, MINIMAX_OPTIONS),
    image("minimax-h3/image-edit", "MiniMax H3 Image · Retouche", "Retouche une à seize images et exporte en PNG ou JPEG.", 1, 16, MINIMAX_OPTIONS),
    image("flux-3/klein-text-to-image", "FLUX 3 Klein · Création", "Crée des images jusqu’en 4K, en PNG, JPEG ou WebP.", 0, 0, FLUX_3_OPTIONS),
    image("flux-3/klein-edit-image", "FLUX 3 Klein · Retouche", "Retouche et combine jusqu’à dix références à partir d’un prompt.", 1, 10, FLUX_3_OPTIONS),
    image("kling-4-0/image", "Kling Image 4.0", "Crée ou retouche une image en 2K, 4K ou 8K avec jusqu’à dix références.", 0, 10, &[
        choice("aspectRatio", &["auto", "9:16", "2:3", "3:4", "1:1", "4:3", "3:2", "16:9", "21:9"], "auto"),
        choice("resolution", &["2k", "4k", "8k"], "2k"),
    ]),
    ModelSpec {
        id: "happywan/video",
        kind: "video",
        label: "HappyWan · Vidéo",
        description: "Vidéo avec son depuis le texte, ou depuis une image de début et/ou de fin ; plans enchaînés jusqu’à 30 secondes.",
        prompt_required: true,
        image_inputs: ImageInputs { min: 0, max: 2 },
        options: &[
            choice("aspectRatio", HAPPYWAN_RATIOS, "adaptive"),
            HAPPYWAN_RESOLUTION,
            HAPPYWAN_DURATION,
            HAPPYWAN_SOUND,
        ],
    },
    ModelSpec {
        id: "happywan/video-reference",
        kind: "video",
        label: "HappyWan · Références",
        description: "Vidéo avec son guidée par une à neuf images de référence (Image1, Image2… dans le prompt).",
        prompt_required: true,
        image_inputs: ImageInputs { min: 1, max: 9 },
        options: &[
            choice("aspectRatio", HAPPYWAN_RATIOS, "adaptive"),
            HAPPYWAN_RESOLUTION,
            HAPPYWAN_DURATION,
            HAPPYWAN_SOUND,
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
        id: "veo3-fast-reference",
        kind: "video",
        label: "Veo 3 Fast · Références",
        description: "Crée une vidéo de huit secondes à partir d’une à trois images de référence.",
        prompt_required: true,
        image_inputs: ImageInputs { min: 1, max: 3 },
        options: &[
            choice("aspectRatio", &["16:9", "9:16"], "16:9"),
            choice("duration", &["8"], "8"),
            choice("resolution", &["720p", "1080p"], "720p"),
        ],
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
        id: "kling-2.6/motion-control",
        kind: "video",
        label: "Kling 2.6 · Motion Control",
        description: "Transfère les mouvements d’une vidéo de référence sur un personnage fourni en image.",
        prompt_required: false,
        image_inputs: ImageInputs { min: 1, max: 1 },
        options: &[
            choice("characterOrientation", &["video", "image"], "video"),
            choice("resolution", &["720p", "1080p"], "720p"),
        ],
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
pub fn estimated_credits(
    model_id: &str,
    options: &BTreeMap<String, String>,
    image_count: usize,
) -> f64 {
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
        "nano-banana-2-1" | "nano-banana-3" => match opt("resolution") {
            "8K" => 18.0,
            "4K" => 9.0,
            "2K" => 6.0,
            _ => 4.0,
        },
        "gpt-image-2-text-to-image" | "gpt-image-2-image-to-image" => match opt("resolution") {
            "4K" => 16.0,
            "2K" => 10.0,
            _ => 6.0,
        },
        "gpt-image-2-6/flare-text-to-image"
        | "gpt-image-2-6/flare-image-to-image"
        | "gpt-image-2-6/sunburst-text-to-image"
        | "gpt-image-2-6/sunburst-image-to-image" => {
            // KIE's medium-quality square output estimates, plus estimated inputs.
            let output = match opt("resolution") {
                "4K" => 26.43,
                "2K" => 15.90,
                _ => 7.82,
            };
            output + 0.1 + 2.2 * image_count as f64
        }
        "seedream/5-5-text-to-image" | "seedream/5-5-image-to-image" => {
            let base = match opt("resolution") {
                "3K" => 14.2,
                "2K" => 6.3,
                _ => 3.6,
            };
            base + 1.44 * image_count as f64
        }
        "seedream/5-flash-text-to-image" | "seedream/5-flash-image-to-image" => 3.24,
        "minimax-h3/text-to-image" | "minimax-h3/image-edit" => {
            let base = if opt("resolution") == "4K" { 5.5 } else { 1.8 };
            base + 0.5 * image_count as f64
        }
        "flux-3/klein-text-to-image" | "flux-3/klein-edit-image" => match opt("resolution") {
            "4K" => 6.5,
            "2K" => 2.5,
            _ => 1.6,
        },
        "kling-4-0/image" => {
            let base = match opt("resolution") {
                "8k" => 28.3,
                "4k" => 17.0,
                _ => 11.3,
            };
            base + 0.5 * image_count as f64
        }
        "veo3-fast" | "veo3-fast-reference" => match opt("resolution") {
            "1080p" => 65.0,
            _ => 60.0,
        },
        "veo3-quality" => match opt("resolution") {
            "1080p" => 255.0,
            _ => 250.0,
        },
        "happywan/video" | "happywan/video-reference" => {
            // Billed per output second (https://kie.ai/happywan).
            let per_second = match opt("resolution") {
                "1080P" => 40.0,
                "480P" => 10.0,
                _ => 20.0,
            };
            per_second * opt("duration").parse::<f64>().unwrap_or(5.0)
        }
        "kling-2.6/motion-control" => {
            // The input clip sets the duration. Reserve up to the allowed maximum.
            let seconds = if opt("characterOrientation") == "image" {
                10.0
            } else {
                30.0
            };
            let rate = if opt("resolution") == "1080p" {
                20.2
            } else {
                12.6
            };
            seconds * rate
        }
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

pub fn market_slug(id: &str) -> &'static str {
    match id {
        "flux-kontext-pro" | "flux-kontext-max" => "flux-kontext-api",
        "gpt-4o-image" => "4o-image-api",
        "nano-banana-2" => "nano-banana-2",
        "nano-banana-2-1" => "nano-banana-2-1",
        "nano-banana-3" => "nano-banana-3",
        "gpt-image-2-text-to-image" | "gpt-image-2-image-to-image" => "gpt-image-2",
        "gpt-image-2-6/flare-text-to-image"
        | "gpt-image-2-6/flare-image-to-image"
        | "gpt-image-2-6/sunburst-text-to-image"
        | "gpt-image-2-6/sunburst-image-to-image" => "gpt-image-2-6",
        "seedream/5-5-text-to-image" | "seedream/5-5-image-to-image" => "seedream-5-5",
        "seedream/5-flash-text-to-image" | "seedream/5-flash-image-to-image" => {
            "seedream-5-0-flash"
        }
        "minimax-h3/text-to-image" | "minimax-h3/image-edit" => "minimax-h3-image",
        "flux-3/klein-text-to-image" | "flux-3/klein-edit-image" => "flux-3",
        "kling-4-0/image" => "kling-image-4-0",
        "veo3-fast" | "veo3-quality" | "veo3-fast-reference" => "veo-3-1",
        "happywan/video" | "happywan/video-reference" => "happywan",
        "kling-2.6/text-to-video" | "kling-2.6/image-to-video" => "kling-2-6",
        "kling-2.6/motion-control" => "kling-2.6-motion-control",
        "image-upscale" => "image-upscaler",
        _ => "",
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

    #[test]
    fn modern_image_prices_account_for_resolution_and_reference_images() {
        let nano_3 = find("nano-banana-3").unwrap();
        let defaults = resolve_options(nano_3, None).unwrap();
        assert_eq!(defaults["resolution"], "1K");
        assert_eq!(estimated_credits(nano_3.id, &defaults, 0), 4.0);
        for (resolution, credits) in [("2K", 6.0), ("4K", 9.0), ("8K", 18.0)] {
            let options = opts(json!({ "resolution": resolution }));
            let options = resolve_options(nano_3, Some(&options)).unwrap();
            assert_eq!(estimated_credits(nano_3.id, &options, 14), credits);
        }

        let kling = opts(json!({"resolution": "8k"}));
        let kling = resolve_options(find("kling-4-0/image").unwrap(), Some(&kling)).unwrap();
        assert_eq!(estimated_credits("kling-4-0/image", &kling, 2), 29.3);

        let seedream = resolve_options(find("seedream/5-5-image-to-image").unwrap(), None).unwrap();
        assert!(
            (estimated_credits("seedream/5-5-image-to-image", &seedream, 2) - 9.18).abs() < 0.0001
        );
        for model in MODELS {
            assert!(
                !market_slug(model.id).is_empty(),
                "{} has no market page",
                model.id
            );
        }
    }
}
