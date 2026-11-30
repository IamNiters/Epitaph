//! Small in-memory fixed-window rate limiter, keyed by bucket and client IP.
//! Good enough for a single API instance; move to Redis when scaling out.

use std::{
    collections::HashMap,
    net::{IpAddr, Ipv4Addr, SocketAddr},
    sync::Mutex,
    time::{Duration, Instant},
};

use axum::{
    extract::{ConnectInfo, FromRequestParts},
    http::request::Parts,
};

use crate::error::AppError;

const WINDOW: Duration = Duration::from_secs(60);

/// (bucket, client IP) -> (window start, requests in window)
type Entries = HashMap<(&'static str, IpAddr), (Instant, u32)>;

pub struct RateLimiter {
    per_window: u32,
    entries: Mutex<Entries>,
}

impl RateLimiter {
    pub fn per_minute(per_window: u32) -> Self {
        Self {
            per_window,
            entries: Mutex::new(Entries::new()),
        }
    }

    pub fn check(&self, bucket: &'static str, ip: IpAddr) -> Result<(), AppError> {
        let now = Instant::now();
        let mut entries = self.entries.lock().unwrap_or_else(|e| e.into_inner());

        if entries.len() > 10_000 {
            entries.retain(|_, (start, _)| now.duration_since(*start) < WINDOW);
        }

        let entry = entries.entry((bucket, ip)).or_insert((now, 0));
        if now.duration_since(entry.0) >= WINDOW {
            *entry = (now, 0);
        }
        if entry.1 >= self.per_window {
            let retry = WINDOW.saturating_sub(now.duration_since(entry.0));
            return Err(AppError::RateLimited {
                retry_after_secs: retry.as_secs().max(1),
            });
        }
        entry.1 += 1;
        Ok(())
    }
}

/// Peer IP of the TCP connection. Falls back to loopback when the server is
/// not run with connect info (e.g. in tests).
#[derive(Debug, Clone, Copy)]
pub struct ClientIp(pub IpAddr);

impl<S: Send + Sync> FromRequestParts<S> for ClientIp {
    type Rejection = std::convert::Infallible;

    async fn from_request_parts(parts: &mut Parts, _: &S) -> Result<Self, Self::Rejection> {
        Ok(ClientIp(
            parts
                .extensions
                .get::<ConnectInfo<SocketAddr>>()
                .map(|c| c.0.ip())
                .unwrap_or(IpAddr::V4(Ipv4Addr::LOCALHOST)),
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_after_limit_per_bucket() {
        let limiter = RateLimiter::per_minute(2);
        let ip = IpAddr::V4(Ipv4Addr::LOCALHOST);
        assert!(limiter.check("login", ip).is_ok());
        assert!(limiter.check("login", ip).is_ok());
        assert!(limiter.check("login", ip).is_err());
        assert!(limiter.check("waitlist", ip).is_ok());
    }
}
