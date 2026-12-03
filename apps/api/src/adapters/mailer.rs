use std::time::Duration;

use anyhow::{bail, Context};
use async_trait::async_trait;
use serde_json::json;

use crate::{config::ResendConfig, modules::password_resets::TTL_MINUTES};

#[async_trait]
pub trait Mailer: Send + Sync {
    async fn send_password_reset(&self, to: &str, reset_link: &str) -> anyhow::Result<()>;
}

/// Local development only.
pub struct LogMailer;

#[async_trait]
impl Mailer for LogMailer {
    async fn send_password_reset(&self, to: &str, reset_link: &str) -> anyhow::Result<()> {
        tracing::info!(to, reset_link, "password reset link (development)");
        Ok(())
    }
}

pub struct ResendMailer {
    http: reqwest::Client,
    endpoint: String,
    config: ResendConfig,
}

impl ResendMailer {
    pub fn new(config: ResendConfig) -> anyhow::Result<Self> {
        Ok(Self {
            http: reqwest::Client::builder()
                .timeout(Duration::from_secs(10))
                .redirect(reqwest::redirect::Policy::none())
                .build()?,
            endpoint: "https://api.resend.com/emails".into(),
            config,
        })
    }
}

#[async_trait]
impl Mailer for ResendMailer {
    async fn send_password_reset(&self, to: &str, reset_link: &str) -> anyhow::Result<()> {
        let message = format!(
            "Bonjour,\n\nPour choisir un nouveau mot de passe Epitaph, ouvrez ce lien :\n\n\
             {reset_link}\n\nCe lien est utilisable une seule fois et expire dans {TTL_MINUTES} minutes.\n\
             Si vous n’avez pas demandé cette réinitialisation, ignorez cet e-mail.\n\nL’équipe Epitaph"
        );
        let response = self
            .http
            .post(&self.endpoint)
            .bearer_auth(&self.config.api_key)
            .json(&json!({
                "from": self.config.from,
                "to": [to],
                "subject": "Réinitialisez votre mot de passe Epitaph",
                "text": message,
            }))
            .send()
            .await
            .context("could not reach Resend")?;
        if !response.status().is_success() {
            bail!(
                "Resend rejected the password reset email ({})",
                response.status()
            );
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use axum::{http::StatusCode, routing::post, Json, Router};
    use serde_json::Value;

    use super::*;

    #[tokio::test]
    async fn resend_sends_the_reset_link_and_reports_rejection() {
        let link = "https://epitaph.example/reset-password?token=sample";
        let app = Router::new().route(
            "/emails",
            post(
                move |headers: axum::http::HeaderMap, Json(body): Json<Value>| async move {
                    assert_eq!(headers["authorization"], "Bearer test-key");
                    assert_eq!(body["from"], "Epitaph <no-reply@epitaph.example>");
                    assert_eq!(body["subject"], "Réinitialisez votre mot de passe Epitaph");
                    assert!(body["text"].as_str().unwrap().contains(link));
                    match body["to"][0].as_str().unwrap() {
                        "user@example.com" => StatusCode::OK,
                        "rejected@example.com" => StatusCode::UNPROCESSABLE_ENTITY,
                        _ => panic!("unexpected recipient"),
                    }
                },
            ),
        );
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let mut mailer = ResendMailer::new(ResendConfig {
            api_key: "test-key".into(),
            from: "Epitaph <no-reply@epitaph.example>".into(),
        })
        .unwrap();
        mailer.endpoint = format!("http://{}/emails", listener.local_addr().unwrap());
        let server = tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });

        mailer
            .send_password_reset("user@example.com", link)
            .await
            .unwrap();
        let error = mailer
            .send_password_reset("rejected@example.com", link)
            .await
            .unwrap_err();
        assert!(error.to_string().contains("422"));
        server.abort();
    }
}
