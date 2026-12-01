//! Language model adapter (Claude Messages API over raw HTTP: Rust has no
//! official Anthropic SDK). Used by the GraphLabs prompt assistant and the
//! Battle Prompt scoring. Without `ANTHROPIC_API_KEY` these features answer
//! 503: nothing is simulated.

use async_trait::async_trait;
use serde::Deserialize;
use serde_json::{json, Value};

use crate::{
    config::LlmConfig,
    error::{AppError, AppResult},
};

const API_VERSION: &str = "2026-10-21";
/// Server-side fallback on a safety refusal (Opus 5.5 code opts in by default).
const FALLBACK_BETA: &str = "server-side-fallback-2026-07-01";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Role {
    User,
    Assistant,
}

#[derive(Debug, Clone)]
pub struct LlmRequest {
    pub system: String,
    pub messages: Vec<(Role, String)>,
    pub max_tokens: u32,
    /// "low" for quick chat replies; the model's default otherwise.
    pub effort: Option<&'static str>,
    /// When set, the answer is constrained to JSON matching this schema.
    pub json_schema: Option<Value>,
}

#[async_trait]
pub trait LanguageModel: Send + Sync {
    fn name(&self) -> &str;
    /// Returns the concatenated text of the answer.
    async fn complete(&self, req: LlmRequest) -> AppResult<String>;
}

pub struct AnthropicModel {
    http: reqwest::Client,
    api_key: String,
    model: String,
    base_url: String,
}

impl AnthropicModel {
    pub fn new(config: &LlmConfig) -> anyhow::Result<Self> {
        Ok(Self {
            http: reqwest::Client::builder()
                .timeout(std::time::Duration::from_secs(90))
                .build()?,
            api_key: config.api_key.clone(),
            model: config.model.clone(),
            base_url: config.base_url.clone(),
        })
    }
}

/// Request body for `POST /v1/messages`.
pub fn request_body(model: &str, req: &LlmRequest) -> Value {
    let messages: Vec<Value> = req
        .messages
        .iter()
        .map(|(role, text)| {
            json!({
                "role": match role { Role::User => "user", Role::Assistant => "assistant" },
                "content": text,
            })
        })
        .collect();
    let mut output_config = serde_json::Map::new();
    if let Some(effort) = req.effort {
        output_config.insert("effort".into(), json!(effort));
    }
    if let Some(schema) = &req.json_schema {
        output_config.insert(
            "format".into(),
            json!({ "type": "json_schema", "schema": schema }),
        );
    }
    let mut body = json!({
        "model": model,
        "max_tokens": req.max_tokens,
        "system": req.system,
        "messages": messages,
        "fallbacks": "default",
    });
    if !output_config.is_empty() {
        body["output_config"] = Value::Object(output_config);
    }
    body
}

#[derive(Deserialize)]
struct MessageResponse {
    #[serde(default)]
    content: Vec<Value>,
    stop_reason: Option<String>,
}

#[derive(Deserialize)]
struct ErrorEnvelope {
    error: ErrorBody,
}

#[derive(Deserialize)]
struct ErrorBody {
    #[serde(rename = "type")]
    kind: String,
    message: String,
}

/// Extracts the text of a Messages API response.
pub fn parse_response(raw: &Value) -> AppResult<String> {
    let res: MessageResponse =
        serde_json::from_value(raw.clone()).map_err(|_| AppError::Provider {
            code: "llm_bad_response",
            message: "réponse inattendue du modèle de langage".into(),
        })?;
    if res.stop_reason.as_deref() == Some("refusal") {
        return Err(AppError::Provider {
            code: "llm_refusal",
            message: "le modèle a refusé de répondre à cette demande".into(),
        });
    }
    let text: String = res
        .content
        .iter()
        .filter(|b| b["type"] == "text")
        .filter_map(|b| b["text"].as_str())
        .collect::<Vec<_>>()
        .join("");
    if text.trim().is_empty() {
        return Err(AppError::Provider {
            code: "llm_empty",
            message: "le modèle n'a renvoyé aucun texte".into(),
        });
    }
    Ok(text)
}

#[async_trait]
impl LanguageModel for AnthropicModel {
    fn name(&self) -> &str {
        &self.model
    }

    async fn complete(&self, req: LlmRequest) -> AppResult<String> {
        let res = self
            .http
            .post(format!("{}/v1/messages", self.base_url))
            .header("x-api-key", &self.api_key)
            .header("anthropic-version", API_VERSION)
            .header("anthropic-beta", FALLBACK_BETA)
            .json(&request_body(&self.model, &req))
            .send()
            .await
            .map_err(|e| {
                tracing::warn!(error = %e, "LLM request failed");
                AppError::Provider {
                    code: "llm_unreachable",
                    message: "le modèle de langage est injoignable".into(),
                }
            })?;
        let status = res.status();
        let raw: Value = res.json().await.unwrap_or(Value::Null);
        if !status.is_success() {
            let detail = serde_json::from_value::<ErrorEnvelope>(raw)
                .map(|e| format!("{}: {}", e.error.kind, e.error.message))
                .unwrap_or_else(|_| status.to_string());
            tracing::warn!(%status, %detail, "LLM error");
            return Err(AppError::Provider {
                code: if status.as_u16() == 429 {
                    "llm_rate_limited"
                } else {
                    "llm_error"
                },
                message: "le modèle de langage a renvoyé une erreur, réessayez".into(),
            });
        }
        parse_response(&raw)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn body_has_schema_effort_and_fallbacks() {
        let body = request_body(
            "claude-opus-5-5",
            &LlmRequest {
                system: "s".into(),
                messages: vec![(Role::User, "hi".into())],
                max_tokens: 100,
                effort: Some("low"),
                json_schema: Some(json!({"type": "object"})),
            },
        );
        assert_eq!(body["output_config"]["effort"], "low");
        assert_eq!(body["output_config"]["format"]["type"], "json_schema");
        assert_eq!(body["fallbacks"], "default");
        assert_eq!(body["messages"][0]["role"], "user");
        assert!(body.get("temperature").is_none());
    }

    #[test]
    fn parses_text_and_refusal() {
        let ok = json!({"content": [{"type": "thinking", "thinking": ""}, {"type": "text", "text": "Bonjour"}], "stop_reason": "end_turn"});
        assert_eq!(parse_response(&ok).unwrap(), "Bonjour");
        let refused = json!({"content": [], "stop_reason": "refusal"});
        assert!(parse_response(&refused).is_err());
    }
}
