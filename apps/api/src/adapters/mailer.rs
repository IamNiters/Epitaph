use async_trait::async_trait;

/// Outgoing email. No transport is configured yet: the default
/// implementation logs the message in development only.
#[async_trait]
pub trait Mailer: Send + Sync {
    async fn send_password_reset(&self, to: &str, reset_link: &str) -> anyhow::Result<()>;
}

pub struct LogMailer {
    pub reveal_links: bool,
}

#[async_trait]
impl Mailer for LogMailer {
    async fn send_password_reset(&self, to: &str, reset_link: &str) -> anyhow::Result<()> {
        if self.reveal_links {
            tracing::info!(
                to,
                reset_link,
                "password reset email (dev: not sent, link logged)"
            );
        } else {
            tracing::warn!(
                to,
                "password reset requested but no email transport is configured"
            );
        }
        Ok(())
    }
}
