//! KIE AI adapter (https://docs.kie.ai). Uses the generic market endpoints:
//! `POST /api/v1/jobs/createTask` and `GET /api/v1/jobs/recordInfo`.
//! Results are polled (callbacks need a public URL, unavailable locally).

use std::time::Duration;

use async_trait::async_trait;
use serde::Deserialize;
use serde_json::{json, Value};

use super::ai::{GenerationProvider, GenerationRequest, ProviderError, TaskState};
use crate::config::KieConfig;

pub struct KieProvider {
    client: reqwest::Client,
    base_url: String,
}

/// Every KIE response, including errors, uses this envelope (often with HTTP 200).
#[derive(Deserialize)]
struct Envelope {
    code: i64,
    #[serde(default)]
    msg: String,
    data: Option<Value>,
}

impl KieProvider {
    pub fn new(config: &KieConfig) -> anyhow::Result<Self> {
        Ok(Self {
            client: reqwest::Client::builder()
                .timeout(Duration::from_secs(30))
                .build()?,
            base_url: config.base_url.clone(),
        })
    }

    async fn call(
        &self,
        api_key: &str,
        request: reqwest::RequestBuilder,
    ) -> Result<Value, ProviderError> {
        let response = request
            .bearer_auth(api_key)
            .send()
            .await
            .map_err(|e| ProviderError::Unavailable(format!("cannot reach KIE: {e}")))?;
        let http_status = response.status();
        if http_status == reqwest::StatusCode::UNAUTHORIZED {
            return Err(ProviderError::InvalidKey);
        }
        let envelope: Envelope = response.json().await.map_err(|e| {
            ProviderError::Unavailable(format!("unexpected KIE response (HTTP {http_status}): {e}"))
        })?;
        match envelope.code {
            200 => Ok(envelope.data.unwrap_or(Value::Null)),
            402 => Err(ProviderError::InsufficientCredits),
            429 => Err(ProviderError::RateLimited),
            400 | 422 | 501 => {
                if envelope.msg.contains("recordInfo is null") {
                    Err(ProviderError::NotFound)
                } else {
                    Err(ProviderError::Rejected(envelope.msg))
                }
            }
            401 | 403 => Err(ProviderError::InvalidKey),
            code => Err(ProviderError::Unavailable(format!(
                "KIE error {code}: {}",
                envelope.msg
            ))),
        }
    }
}

/// Builds the KIE `createTask` body for one of our catalog models.
pub fn task_body(request: &GenerationRequest) -> Option<Value> {
    let opt = |k: &str| request.options.get(k).cloned().unwrap_or_default();
    let body = match request.model.as_str() {
        "flux-kontext-pro" | "flux-kontext-max" => json!({
            "model": "flux1-kontext",
            "input": with_image(json!({
                "prompt": request.prompt,
                "model": request.model,
                "aspect_ratio": opt("aspectRatio"),
                "output_format": opt("outputFormat"),
                "enable_translation": true,
            }), "input_image", request.image_urls.first().map(|u| json!(u)))
        }),
        "gpt-4o-image" => json!({
            "model": "4o-image-api",
            "input": with_image(
                json!({ "prompt": request.prompt, "size": opt("aspectRatio") }),
                "files_url",
                (!request.image_urls.is_empty()).then(|| json!(request.image_urls)),
            )
        }),
        "nano-banana-2" | "nano-banana-2-1" => json!({
            "model": request.model,
            "input": {
                "prompt": request.prompt,
                "image_input": request.image_urls,
                "aspect_ratio": opt("aspectRatio"),
                "resolution": opt("resolution"),
                "output_format": opt("outputFormat"),
            }
        }),
        "nano-banana-3" => json!({
            "model": request.model,
            "input": with_image(
                json!({
                    "prompt": request.prompt,
                    "aspect_ratio": opt("aspectRatio"),
                    "resolution": opt("resolution"),
                }),
                "image_input",
                image_array(request),
            )
        }),
        "gpt-image-2-text-to-image"
        | "gpt-image-2-image-to-image"
        | "gpt-image-2-6/flare-text-to-image"
        | "gpt-image-2-6/flare-image-to-image"
        | "gpt-image-2-6/sunburst-text-to-image"
        | "gpt-image-2-6/sunburst-image-to-image" => {
            let input = with_image(
                json!({
                    "prompt": request.prompt,
                    "aspect_ratio": opt("aspectRatio"),
                    "resolution": opt("resolution"),
                    "background": opt("background"),
                }),
                "input_urls",
                image_array(request),
            );
            json!({ "model": request.model, "input": input })
        }
        "seedream/5-5-text-to-image"
        | "seedream/5-5-image-to-image"
        | "seedream/5-flash-text-to-image"
        | "seedream/5-flash-image-to-image" => {
            let input = with_image(
                json!({
                    "prompt": request.prompt,
                    "aspect_ratio": opt("aspectRatio"),
                    "size": opt("resolution"),
                    "output_format": opt("outputFormat"),
                    "nsfw_checker": true,
                }),
                "image_urls",
                image_array(request),
            );
            let background = request.options.get("background").map(|value| json!(value));
            json!({ "model": request.model, "input": with_image(input, "background", background) })
        }
        "minimax-h3/text-to-image"
        | "minimax-h3/image-edit"
        | "flux-3/klein-text-to-image"
        | "flux-3/klein-edit-image"
        | "kling-4-0/image" => {
            let mut input = with_image(
                json!({
                    "prompt": request.prompt,
                    "aspect_ratio": opt("aspectRatio"),
                    "resolution": opt("resolution"),
                }),
                "image_urls",
                image_array(request),
            );
            if let Some(format) = request.options.get("outputFormat") {
                input["output_format"] = json!(format);
            }
            if request.model.starts_with("flux-3/") {
                input["num_images"] = json!(1);
                input["nsfw_checker"] = json!(true);
            }
            if request.model == "kling-4-0/image" {
                input["mode"] = json!("default");
                input["count"] = json!(1);
            }
            json!({ "model": request.model, "input": input })
        }
        "veo3-fast" | "veo3-quality" | "veo3-fast-reference" => json!({
            "model": "veo-3-1",
            "input": {
                "prompt": request.prompt,
                "model": if request.model == "veo3-quality" { "veo3" } else { "veo3_fast" },
                // One image: animated from it; two: first and last frames.
                "generation_type": if request.model == "veo3-fast-reference" {
                    "REFERENCE_2_VIDEO"
                } else if request.image_urls.is_empty() {
                    "TEXT_2_VIDEO"
                } else {
                    "FIRST_AND_LAST_FRAMES_2_VIDEO"
                },
                "image_urls": request.image_urls,
                "aspect_ratio": opt("aspectRatio"),
                "resolution": opt("resolution"),
                "duration": opt("duration").parse::<u32>().unwrap_or(8),
                "enable_translation": true,
            }
        }),
        "happywan/video" | "happywan/video-reference" => {
            let mut input = json!({
                "prompt": request.prompt,
                "resolution": opt("resolution"),
                "aspect_ratio": opt("aspectRatio"),
                "duration": opt("duration").parse::<u32>().unwrap_or(5),
                "audio": opt("sound") != "false",
                "nsfw_checker": true,
            });
            if request.model == "happywan/video-reference" {
                input["reference_image_urls"] = json!(request.image_urls);
            } else {
                // GraphLabs sends the start frame first, then the end frame.
                if let Some(first) = request.image_urls.first() {
                    input["first_frame_url"] = json!(first);
                }
                if let Some(last) = request.image_urls.get(1) {
                    input["last_frame_url"] = json!(last);
                }
            }
            json!({ "model": "happywan/video", "input": input })
        }
        "kling-2.6/motion-control" => json!({
            "model": request.model,
            "input": {
                "prompt": request.prompt,
                "input_urls": request.image_urls,
                "video_urls": request.reference_video_url.iter().collect::<Vec<_>>(),
                "character_orientation": opt("characterOrientation"),
                "mode": opt("resolution"),
            }
        }),
        "kling-2.6/text-to-video" | "kling-2.6/image-to-video" => {
            let mut input = json!({
                "prompt": request.prompt,
                "duration": opt("duration"),
                "sound": opt("sound") == "true",
            });
            if request.model == "kling-2.6/text-to-video" {
                input["aspect_ratio"] = json!(opt("aspectRatio"));
            } else {
                input["image_urls"] = json!(request.image_urls);
            }
            json!({ "model": request.model, "input": input })
        }
        "image-upscale" => json!({
            "model": "kie/image-upscale",
            "input": {
                "image_url": request.image_urls.first().cloned().unwrap_or_default(),
                "upscale_factor": opt("upscaleFactor"),
            }
        }),
        _ => return None,
    };
    Some(body)
}

fn image_array(request: &GenerationRequest) -> Option<Value> {
    (!request.image_urls.is_empty()).then(|| json!(request.image_urls))
}

fn with_image(mut input: Value, key: &str, value: Option<Value>) -> Value {
    if let (Some(v), Some(obj)) = (value, input.as_object_mut()) {
        obj.insert(key.to_owned(), v);
    }
    input
}

/// Extracts result URLs from a `recordInfo` payload. `resultJson` is a JSON
/// string; field naming varies between models, so known variants are tried.
pub fn parse_record(data: &Value) -> TaskState {
    match data.get("state").and_then(Value::as_str).unwrap_or("") {
        "success" => {
            let result: Value = data
                .get("resultJson")
                .and_then(Value::as_str)
                .and_then(|s| serde_json::from_str(s).ok())
                .unwrap_or(Value::Null);
            let urls = ["resultUrls", "result_urls"]
                .iter()
                .find_map(|k| {
                    result
                        .get(k)
                        .or_else(|| result.get("data").and_then(|d| d.get(k)))
                })
                .and_then(Value::as_array)
                .map(|a| {
                    a.iter()
                        .filter_map(Value::as_str)
                        .map(str::to_owned)
                        .collect::<Vec<_>>()
                })
                .unwrap_or_default();
            if urls.is_empty() {
                TaskState::Failed {
                    reason: "provider reported success without any result".into(),
                }
            } else {
                TaskState::Succeeded {
                    urls,
                    credits: data.get("creditsConsumed").and_then(Value::as_f64),
                }
            }
        }
        "fail" => TaskState::Failed {
            reason: data
                .get("failMsg")
                .and_then(Value::as_str)
                .filter(|s| !s.is_empty())
                .unwrap_or("generation failed")
                .to_owned(),
        },
        // waiting, queuing, generating, or anything new
        _ => TaskState::Pending,
    }
}

#[async_trait]
impl GenerationProvider for KieProvider {
    fn name(&self) -> &'static str {
        "kie"
    }

    fn supports(&self, model_id: &str) -> bool {
        task_body(&GenerationRequest {
            model: model_id.to_owned(),
            prompt: String::new(),
            options: Default::default(),
            image_urls: vec![],
            reference_video_url: None,
        })
        .is_some()
    }

    async fn submit(
        &self,
        api_key: &str,
        request: &GenerationRequest,
    ) -> Result<String, ProviderError> {
        let body = task_body(request).ok_or_else(|| {
            ProviderError::Rejected(format!("unsupported model {}", request.model))
        })?;
        let data = self
            .call(
                api_key,
                self.client
                    .post(format!("{}/api/v1/jobs/createTask", self.base_url))
                    .json(&body),
            )
            .await?;
        data.get("taskId")
            .and_then(Value::as_str)
            .map(str::to_owned)
            .ok_or_else(|| ProviderError::Unavailable("KIE did not return a taskId".into()))
    }

    async fn status(&self, api_key: &str, task_id: &str) -> Result<TaskState, ProviderError> {
        let data = self
            .call(
                api_key,
                self.client
                    .get(format!("{}/api/v1/jobs/recordInfo", self.base_url))
                    .query(&[("taskId", task_id)]),
            )
            .await?;
        Ok(parse_record(&data))
    }

    async fn balance(&self, api_key: &str) -> Result<f64, ProviderError> {
        let data = self
            .call(
                api_key,
                self.client
                    .get(format!("{}/api/v1/chat/credit", self.base_url)),
            )
            .await?;
        data.as_f64()
            .ok_or_else(|| ProviderError::Unavailable("KIE returned no credit balance".into()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_bodies_for_every_catalog_model() {
        for model in crate::modules::catalog::MODELS {
            let req = GenerationRequest {
                model: model.id.into(),
                prompt: "p".into(),
                options: crate::modules::catalog::resolve_options(model, None).unwrap(),
                image_urls: vec![],
                reference_video_url: None,
            };
            assert!(task_body(&req).is_some(), "{} has no KIE mapping", model.id);
        }
    }

    #[test]
    fn passes_input_images_with_each_model_field_name() {
        let req = |model: &str, urls: &[&str]| GenerationRequest {
            model: model.into(),
            prompt: "p".into(),
            options: Default::default(),
            image_urls: urls.iter().map(|u| u.to_string()).collect(),
            reference_video_url: None,
        };
        let flux = task_body(&req("flux-kontext-pro", &["https://a/1.png"])).unwrap();
        assert_eq!(flux["input"]["input_image"], "https://a/1.png");
        let plain = task_body(&req("flux-kontext-pro", &[])).unwrap();
        assert!(plain["input"].get("input_image").is_none());
        let gpt = task_body(&req(
            "gpt-4o-image",
            &["https://a/1.png", "https://a/2.png"],
        ))
        .unwrap();
        assert_eq!(gpt["input"]["files_url"][1], "https://a/2.png");
        let veo = task_body(&req("veo3-fast", &["https://a/1.png"])).unwrap();
        assert_eq!(
            veo["input"]["generation_type"],
            "FIRST_AND_LAST_FRAMES_2_VIDEO"
        );
        assert_eq!(veo["input"]["image_urls"][0], "https://a/1.png");
        let references = task_body(&req(
            "veo3-fast-reference",
            &["https://a/1.png", "https://a/2.png"],
        ))
        .unwrap();
        assert_eq!(references["input"]["generation_type"], "REFERENCE_2_VIDEO");
        assert_eq!(references["input"]["image_urls"][1], "https://a/2.png");
        let mut motion = req("kling-2.6/motion-control", &["https://a/1.png"]);
        motion.reference_video_url = Some("https://a/motion.mp4".into());
        let motion = task_body(&motion).unwrap();
        assert_eq!(motion["input"]["input_urls"], json!(["https://a/1.png"]));
        assert_eq!(
            motion["input"]["video_urls"],
            json!(["https://a/motion.mp4"])
        );
        let up = task_body(&req("image-upscale", &["https://a/1.png"])).unwrap();
        assert_eq!(up["input"]["image_url"], "https://a/1.png");
    }

    #[test]
    fn maps_market_image_and_video_options() {
        let body = |id, overrides: Value, images: &[&str]| {
            let model = crate::modules::catalog::find(id).unwrap();
            let options =
                crate::modules::catalog::resolve_options(model, overrides.as_object()).unwrap();
            task_body(&GenerationRequest {
                model: id.into(),
                prompt: "Un plan fixe".into(),
                options,
                image_urls: images.iter().map(|url| url.to_string()).collect(),
                reference_video_url: None,
            })
            .unwrap()
        };
        let nano = body("nano-banana-2", json!({"resolution": "4K"}), &[]);
        assert_eq!(nano["input"]["resolution"], "4K");
        assert_eq!(nano["input"]["image_input"], json!([]));
        assert_eq!(nano["input"]["output_format"], "jpg");

        assert_eq!(
            body("nano-banana-3", json!({}), &[]),
            json!({
                "model": "nano-banana-3",
                "input": {
                    "prompt": "Un plan fixe",
                    "aspect_ratio": "auto",
                    "resolution": "1K",
                }
            })
        );
        let nano_3 = body(
            "nano-banana-3",
            json!({"resolution": "8K"}),
            &["https://a/1.png"],
        );
        assert_eq!(
            nano_3,
            json!({
                "model": "nano-banana-3",
                "input": {
                    "prompt": "Un plan fixe",
                    "image_input": ["https://a/1.png"],
                    "aspect_ratio": "auto",
                    "resolution": "8K",
                }
            })
        );

        let text = body(
            "kling-2.6/text-to-video",
            json!({"sound": "true", "duration": "10", "aspectRatio": "9:16"}),
            &[],
        );
        assert_eq!(text["input"]["duration"], "10");
        assert_eq!(text["input"]["sound"], true);
        assert_eq!(text["input"]["aspect_ratio"], "9:16");
        assert!(text["input"].get("image_urls").is_none());

        let wan = body("happywan/video", json!({}), &[]);
        assert_eq!(wan["model"], "happywan/video");
        assert_eq!(wan["input"]["duration"], 5);
        assert_eq!(wan["input"]["audio"], true);
        assert_eq!(wan["input"]["resolution"], "720P");
        assert!(wan["input"].get("first_frame_url").is_none());
        let frames = body(
            "happywan/video",
            json!({"sound": "false", "duration": "15", "resolution": "1080P"}),
            &["https://a/1.png", "https://a/2.png"],
        );
        assert_eq!(frames["input"]["first_frame_url"], "https://a/1.png");
        assert_eq!(frames["input"]["last_frame_url"], "https://a/2.png");
        assert_eq!(frames["input"]["audio"], false);
        assert_eq!(frames["input"]["duration"], 15);
        let refs = body(
            "happywan/video-reference",
            json!({}),
            &["https://a/1.png", "https://a/2.png"],
        );
        assert_eq!(refs["model"], "happywan/video");
        assert_eq!(
            refs["input"]["reference_image_urls"],
            json!(["https://a/1.png", "https://a/2.png"])
        );
        assert!(refs["input"].get("first_frame_url").is_none());

        let image = body("kling-2.6/image-to-video", json!({}), &["https://a/1.png"]);
        assert_eq!(image["input"]["image_urls"], json!(["https://a/1.png"]));
        assert_eq!(image["input"]["sound"], false);
        assert!(image["input"].get("aspect_ratio").is_none());
    }

    #[test]
    fn parses_record_states() {
        let ok = json!({"state": "success", "creditsConsumed": 5,
            "resultJson": "{\"resultUrls\":[\"https://r/1.png\"]}"});
        assert!(matches!(
            parse_record(&ok),
            TaskState::Succeeded { urls, credits: Some(c) } if urls == ["https://r/1.png"] && c == 5.0
        ));
        let fail = json!({"state": "fail", "failMsg": "nsfw"});
        assert!(matches!(parse_record(&fail), TaskState::Failed { reason } if reason == "nsfw"));
        assert!(matches!(
            parse_record(&json!({"state": "generating"})),
            TaskState::Pending
        ));
    }
}
