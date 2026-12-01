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
            "input": {
                "prompt": request.prompt,
                "model": request.model,
                "aspect_ratio": opt("aspectRatio"),
                "output_format": opt("outputFormat"),
                "enable_translation": true,
            }
        }),
        "gpt-4o-image" => json!({
            "model": "4o-image-api",
            "input": { "prompt": request.prompt, "size": opt("aspectRatio") }
        }),
        "veo3-fast" | "veo3-quality" => json!({
            "model": "veo-3-1",
            "input": {
                "prompt": request.prompt,
                "model": if request.model == "veo3-fast" { "veo3_fast" } else { "veo3" },
                "generation_type": "TEXT_2_VIDEO",
                "aspect_ratio": opt("aspectRatio"),
                "resolution": opt("resolution"),
                "duration": opt("duration").parse::<u32>().unwrap_or(8),
                "enable_translation": true,
            }
        }),
        "image-upscale" => json!({
            "model": "kie/image-upscale",
            "input": { "image_url": opt("imageUrl"), "upscale_factor": opt("upscaleFactor") }
        }),
        _ => return None,
    };
    Some(body)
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
                options: crate::modules::catalog::resolve_options(
                    model,
                    Some(
                        json!({"imageUrl": "https://x.io/a.png"})
                            .as_object()
                            .filter(|_| model.id == "image-upscale")
                            .unwrap_or(&Default::default()),
                    ),
                )
                .unwrap(),
            };
            assert!(task_body(&req).is_some(), "{} has no KIE mapping", model.id);
        }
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
