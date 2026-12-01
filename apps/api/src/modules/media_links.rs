//! Temporary public links to a media file, so an AI provider can download an
//! input image without an account: `/api/v1/public/media/{id}?exp=…&sig=…`.
//! The signature covers the id and the expiry; links last a few hours.

use chrono::Utc;
use uuid::Uuid;

use crate::secrets::SecretBox;

/// Long enough for a queued provider task to fetch the image.
pub const LIFETIME_SECS: i64 = 6 * 3600;

fn message(id: Uuid, exp: i64) -> String {
    format!("media:{id}:{exp}")
}

/// Absolute URL under `public_base` (e.g. `https://epitaph.fr`).
pub fn signed_url(secrets: &SecretBox, public_base: &str, id: Uuid) -> String {
    let exp = Utc::now().timestamp() + LIFETIME_SECS;
    let sig = secrets.sign(&message(id, exp));
    format!("{public_base}/api/v1/public/media/{id}?exp={exp}&sig={sig}")
}

pub fn is_valid(secrets: &SecretBox, id: Uuid, exp: i64, sig: &str) -> bool {
    exp >= Utc::now().timestamp() && secrets.verify(&message(id, exp), sig)
}

#[cfg(test)]
mod tests {
    use super::*;
    use base64::{engine::general_purpose::STANDARD, Engine};

    #[test]
    fn links_are_bound_to_media_and_expiry() {
        let secrets = SecretBox::from_base64(&STANDARD.encode([3u8; 32])).unwrap();
        let id = Uuid::new_v4();
        let url = signed_url(&secrets, "https://epitaph.fr", id);
        let query = url.split('?').nth(1).unwrap();
        let exp: i64 = query.split('&').next().unwrap()[4..].parse().unwrap();
        let sig = &query.split("sig=").nth(1).unwrap();
        assert!(is_valid(&secrets, id, exp, sig));
        assert!(!is_valid(&secrets, Uuid::new_v4(), exp, sig), "other media");
        assert!(!is_valid(&secrets, id, exp + 1, sig), "changed expiry");
        assert!(!is_valid(&secrets, id, exp, "00"), "bad signature");
        let past = Utc::now().timestamp() - 1;
        let old = secrets.sign(&message(id, past));
        assert!(!is_valid(&secrets, id, past, &old), "expired");
    }
}
