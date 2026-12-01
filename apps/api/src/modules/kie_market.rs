//! Public KIE marketplace discovery. Generation still goes through the
//! separately validated model catalog and billing code.
use std::{
    collections::HashMap,
    sync::Arc,
    time::{Duration, Instant},
};

use anyhow::{ensure, Context};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tokio::sync::{Mutex, RwLock, Semaphore};
use url::Url;

use crate::error::{AppError, AppResult};

const LIST_URL: &str = "https://api.kie.ai/api/v1/playground/pagePlaygroundGroup";
const MARKET_URL: &str = "https://kie.ai";
const TTL: Duration = Duration::from_secs(60 * 60);
const MAX_PAGES: usize = 25;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Record {
    path: String,
    group_name: String,
    #[serde(default)]
    provider: Option<String>,
    #[serde(default)]
    tagline: Option<String>,
    #[serde(default)]
    task_type: Option<Vec<String>>,
    #[serde(default)]
    cover_link: Option<String>,
    #[serde(default)]
    create_time: Option<u64>,
    #[serde(default)]
    price_info_json: Option<String>,
}

#[derive(Deserialize)]
struct MarketPage {
    records: Vec<Record>,
    total: usize,
    pages: usize,
}

#[derive(Deserialize)]
struct MarketEnvelope {
    code: u16,
    data: Option<MarketPage>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MarketModel {
    slug: String,
    name: String,
    provider: String,
    description: String,
    tasks: Vec<String>,
    cover_url: Option<String>,
    listed_at: Option<u64>,
    starting_price_usd: Option<f64>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MarketVariant {
    pub id: String,
    label: String,
    description: String,
    docs_url: Option<String>,
    pricing: String,
    media_kind: Option<String>,
    example_urls: Vec<String>,
    parameters: Vec<MarketParameter>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct MarketParameter {
    name: String,
    description: String,
    kind: String,
    required: bool,
    choices: Vec<String>,
    default_value: Option<String>,
    min: Option<f64>,
    max: Option<f64>,
    max_files: Option<u64>,
}

struct Cached<T> {
    checked_at: Instant,
    data: Arc<Vec<T>>,
}

pub struct KieMarket {
    http: reqwest::Client,
    models: Mutex<Option<Cached<MarketModel>>>,
    variants: RwLock<HashMap<String, Cached<MarketVariant>>>,
    detail_slots: Semaphore,
}

impl KieMarket {
    pub fn new() -> anyhow::Result<Self> {
        Ok(Self {
            http: reqwest::Client::builder()
                .timeout(Duration::from_secs(8))
                .redirect(reqwest::redirect::Policy::none())
                .build()?,
            models: Mutex::new(None),
            variants: RwLock::new(HashMap::new()),
            detail_slots: Semaphore::new(6),
        })
    }

    pub async fn models(&self) -> AppResult<Arc<Vec<MarketModel>>> {
        let mut cache = self.models.lock().await;
        if let Some(entry) = cache
            .as_ref()
            .filter(|entry| entry.checked_at.elapsed() < TTL)
        {
            return Ok(entry.data.clone());
        }
        let fresh = tokio::time::timeout(Duration::from_secs(18), self.fetch_models())
            .await
            .context("KIE market refresh timed out")
            .and_then(|result| result);
        match fresh {
            Ok(models) => {
                let data = Arc::new(models);
                *cache = Some(Cached {
                    checked_at: Instant::now(),
                    data: data.clone(),
                });
                Ok(data)
            }
            Err(error) => {
                tracing::warn!(%error, "KIE market list unavailable");
                if let Some(entry) = cache.as_mut() {
                    // Keep the last complete list and retry after a minute.
                    entry.checked_at = Instant::now() - (TTL - Duration::from_secs(60));
                    return Ok(entry.data.clone());
                }
                Err(unavailable())
            }
        }
    }

    async fn fetch_models(&self) -> anyhow::Result<Vec<MarketModel>> {
        let first = self.fetch_page(1).await?;
        ensure!(
            first.pages > 0 && first.pages <= MAX_PAGES && first.total > 0,
            "unexpected KIE pagination"
        );
        let mut records = first.records;
        for page in 2..=first.pages {
            records.extend(self.fetch_page(page).await?.records);
        }
        let mut seen = std::collections::HashSet::new();
        let models = records
            .into_iter()
            .filter_map(normalize_model)
            .filter(|model| seen.insert(model.slug.clone()))
            .collect::<Vec<_>>();
        ensure!(!models.is_empty(), "empty KIE market");
        Ok(models)
    }

    async fn fetch_page(&self, page: usize) -> anyhow::Result<MarketPage> {
        let response = self.http.post(LIST_URL)
            .json(&json!({"pageNum": page, "pageSize": 100, "groupName": "", "tasks": [], "provider": []}))
            .send().await?.error_for_status()?;
        let body: MarketEnvelope =
            serde_json::from_slice(&limited_body(response, 2_000_000).await?)?;
        ensure!(body.code == 200, "KIE market returned code {}", body.code);
        body.data.context("KIE market returned no data")
    }

    pub async fn variants(&self, slug: &str) -> AppResult<Arc<Vec<MarketVariant>>> {
        if !valid_slug(slug) || !self.models().await?.iter().any(|model| model.slug == slug) {
            return Err(AppError::NotFound);
        }
        let stale = self
            .variants
            .read()
            .await
            .get(slug)
            .map(|entry| (entry.checked_at.elapsed(), entry.data.clone()));
        if let Some((_, data)) = stale.as_ref().filter(|(age, _)| *age < TTL) {
            return Ok(data.clone());
        }
        let _slot = self.detail_slots.try_acquire().map_err(|_| unavailable())?;
        match self.fetch_variants(slug).await {
            Ok(variants) => {
                let data = Arc::new(variants);
                let mut cache = self.variants.write().await;
                cache.retain(|_, entry| entry.checked_at.elapsed() < TTL * 24);
                cache.insert(
                    slug.into(),
                    Cached {
                        checked_at: Instant::now(),
                        data: data.clone(),
                    },
                );
                Ok(data)
            }
            Err(error) => {
                tracing::warn!(%slug, %error, "KIE model detail unavailable");
                stale.map(|(_, data)| data).ok_or_else(unavailable)
            }
        }
    }

    async fn fetch_variants(&self, slug: &str) -> anyhow::Result<Vec<MarketVariant>> {
        let response = self
            .http
            .get(format!("{MARKET_URL}/{slug}"))
            .send()
            .await?
            .error_for_status()?;
        let html = String::from_utf8(limited_body(response, 8_000_000).await?)?;
        parse_variants(&html)
    }
}

fn unavailable() -> AppError {
    AppError::ServiceUnavailable("Le catalogue KIE est momentanément indisponible.".into())
}

async fn limited_body(mut response: reqwest::Response, limit: usize) -> anyhow::Result<Vec<u8>> {
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await? {
        ensure!(
            body.len() + chunk.len() <= limit,
            "KIE response exceeded size limit"
        );
        body.extend_from_slice(&chunk);
    }
    Ok(body)
}

fn valid_slug(slug: &str) -> bool {
    slug.len() <= 180
        && slug.split('/').all(|segment| {
            segment
                .as_bytes()
                .first()
                .is_some_and(u8::is_ascii_alphanumeric)
                && segment
                    .bytes()
                    .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'.' | b'-' | b'_'))
        })
}

fn trusted_url(value: &str, hosts: &[&str]) -> Option<String> {
    let url = Url::parse(value)
        .or_else(|_| Url::parse(MARKET_URL)?.join(value))
        .ok()?;
    let host = url.host_str()?;
    (url.scheme() == "https"
        && url.port().is_none()
        && url.username().is_empty()
        && url.password().is_none()
        && hosts.contains(&host))
    .then(|| url.into())
}

fn media_url(url: &str) -> Option<String> {
    trusted_url(
        url,
        &[
            "kie.ai",
            "static.aiquickdraw.com",
            "file.aiquickdraw.com",
            "asset.redpandaai.co",
        ],
    )
}

fn normalize_model(record: Record) -> Option<MarketModel> {
    if !valid_slug(&record.path) || record.group_name.trim().is_empty() {
        return None;
    }
    let starting_price_usd = record
        .price_info_json
        .as_deref()
        .and_then(|price| serde_json::from_str::<Value>(price).ok())
        .and_then(|price| {
            price["price"].as_f64().or_else(|| {
                price["price"]
                    .as_str()?
                    .trim()
                    .trim_start_matches('$')
                    .parse()
                    .ok()
            })
        })
        .filter(|price| price.is_finite() && *price > 0.0);
    Some(MarketModel {
        slug: record.path,
        name: record.group_name,
        provider: record
            .provider
            .filter(|value| !value.is_empty())
            .unwrap_or_else(|| "Autre".into()),
        description: record.tagline.unwrap_or_default(),
        tasks: record.task_type.unwrap_or_default(),
        cover_url: record.cover_link.as_deref().and_then(media_url),
        listed_at: record.create_time,
        starting_price_usd,
    })
}

fn parse_variants(html: &str) -> anyhow::Result<Vec<MarketVariant>> {
    let (_, after_open) = html
        .split_once(r#"<script id="__NEXT_DATA__" type="application/json">"#)
        .context("KIE model metadata not found")?;
    let (data, _) = after_open
        .split_once("</script>")
        .context("KIE model metadata incomplete")?;
    let data: Value = serde_json::from_str(data)?;
    let variants = data
        .pointer("/props/pageProps/pageData/groupData")
        .and_then(Value::as_array)
        .context("KIE model variants not found")?;
    Ok(variants
        .iter()
        .take(40)
        .filter_map(normalize_variant)
        .collect())
}

fn plain(value: &Value, max: usize) -> String {
    value
        .as_str()
        .unwrap_or("")
        .trim()
        .chars()
        .take(max)
        .collect()
}

fn display_scalar(value: &Value) -> Option<String> {
    match value {
        Value::String(value) if !value.is_empty() && value.len() <= 100 => Some(value.clone()),
        Value::Bool(_) | Value::Number(_) => Some(value.to_string()),
        _ => None,
    }
}

fn normalize_variant(variant: &Value) -> Option<MarketVariant> {
    let id = plain(&variant["model"], 180);
    if id.is_empty() {
        return None;
    }
    let frame = &variant["playgroundData"];
    let parameters = frame["formContent"]
        .as_array()
        .into_iter()
        .flatten()
        .take(60)
        .filter_map(normalize_parameter)
        .collect();
    let examples = variant["examplesData"]["examples"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|example| example["output"]["outputMediaUrls"].as_array())
        .flatten();
    let media = frame["outputMediaUrls"]
        .as_array()
        .into_iter()
        .flatten()
        .chain(
            frame["outputDefaultValue"]["outputMediaUrls"]
                .as_array()
                .into_iter()
                .flatten(),
        )
        .chain(examples);
    let mut seen = std::collections::HashSet::new();
    let example_urls = media
        .filter_map(|item| item["mediaUrl"].as_str().and_then(media_url))
        .filter(|url| seen.insert(url.clone()))
        .take(6)
        .collect();
    let label = plain(&variant["path"], 180);
    Some(MarketVariant {
        label: if label.is_empty() { id.clone() } else { label },
        id,
        description: plain(&variant["seoDescription"], 1300),
        docs_url: variant["apiDocumentUrl"]
            .as_str()
            .and_then(|url| trusted_url(url, &["docs.kie.ai"])),
        pricing: plain(&variant["pricingDesc"], 2300),
        media_kind: ["image", "video", "audio"]
            .into_iter()
            .find(|kind| frame["outputMediaType"].as_str() == Some(kind))
            .map(str::to_owned),
        example_urls,
        parameters,
    })
}

fn normalize_parameter(field: &Value) -> Option<MarketParameter> {
    let props = &field["props"];
    let name = plain(&props["parameterKey"], 120);
    if name.is_empty() {
        return None;
    }
    let kind = match field["type"].as_str().unwrap_or("") {
        "PlaygroundFileUpload" => "Fichier",
        "PlaygroundSwitch" | "PlaygroundCheckbox" => "Oui / Non",
        "PlaygroundSlider" | "PlaygroundInputNumber" => "Nombre",
        "PlaygroundRadio" | "PlaygroundSelect" => "Choix",
        "PlaygroundUniversalForm" => "Objet",
        _ => "Texte",
    };
    let choices = ["selectOption", "radioOptions"]
        .into_iter()
        .filter_map(|key| props[key].as_array())
        .flatten()
        .filter_map(|item| display_scalar(&item["value"]))
        .take(40)
        .collect();
    let default_value = (kind != "Fichier" && name != "prompt")
        .then(|| display_scalar(&props["defaultValue"]))
        .flatten();
    Some(MarketParameter {
        name,
        description: plain(&props["note"], 900),
        kind: kind.into(),
        required: props["required"].as_bool().unwrap_or(false),
        choices,
        default_value,
        min: props["min"]
            .as_f64()
            .or_else(|| props["minLength"].as_f64()),
        max: props["max"]
            .as_f64()
            .or_else(|| props["maxLength"].as_f64()),
        max_files: if kind != "Fichier" {
            None
        } else if props["multiple"].as_bool() == Some(false) {
            Some(1)
        } else {
            props["limitFile"].as_u64()
        },
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_only_market_paths_and_trusted_media_urls() {
        assert!(valid_slug("google/imagen4"));
        assert!(valid_slug("gpt-image-1.5"));
        for invalid in [
            "",
            "/gpt",
            "gpt/../login",
            "gpt//image",
            "gpt?x=1",
            "gpt%2fother",
        ] {
            assert!(!valid_slug(invalid), "{invalid}");
        }
        assert!(media_url("https://static.aiquickdraw.com/demo.webp").is_some());
        assert!(media_url("https://kie.ai@other.example/demo.webp").is_none());
        assert!(media_url("http://kie.ai/demo.webp").is_none());
        assert!(media_url("javascript:alert(1)").is_none());
    }

    #[test]
    fn extracts_examples_and_playground_options_from_a_model_page() {
        let next = json!({"props": {"pageProps": {"pageData": {"groupData": [{
            "model": "demo/text-to-image",
            "apiDocumentUrl": "https://docs.kie.ai/market/demo",
            "playgroundData": {
                "outputMediaType": "image",
                "outputMediaUrls": [
                    {"mediaUrl": "https://static.aiquickdraw.com/a.webp"},
                    {"mediaUrl": "https://elsewhere.example/a.webp"}
                ],
                "formContent": [
                    {"type": "PlaygroundSelect", "props": {
                        "parameterKey": "resolution", "defaultValue": "2K", "required": true,
                        "selectOption": [{"value": "1K"}, {"value": "2K"}]
                    }},
                    {"type": "PlaygroundFileUpload", "props": {
                        "parameterKey": "image_urls", "multiple": true, "limitFile": 10
                    }}
                ]
            },
            "examplesData": {"examples": [{"output": {"outputMediaUrls": [
                {"mediaUrl": "https://static.aiquickdraw.com/a.webp"},
                {"mediaUrl": "https://static.aiquickdraw.com/b.webp"}
            ]}}]}
        }]}}}});
        let models = parse_variants(&format!(
            r#"<script id="__NEXT_DATA__" type="application/json">{next}</script>"#
        ))
        .unwrap();
        let model = &models[0];
        assert_eq!(model.example_urls.len(), 2);
        assert_eq!(model.media_kind.as_deref(), Some("image"));
        assert_eq!(model.parameters[0].choices, ["1K", "2K"]);
        assert!(model.parameters[0].required);
        assert_eq!(model.parameters[1].max_files, Some(10));
        assert_eq!(model.parameters[1].default_value, None);
    }
}
