//! Encryption at rest for provider API keys (AES-256-GCM). The master key
//! comes from `SECRETS_KEY` (32 random bytes, base64); stored keys are never
//! sent back to clients, only a short hint.

use aes_gcm::{
    aead::{Aead, AeadCore, KeyInit, OsRng},
    Aes256Gcm, Key, Nonce,
};
use anyhow::{bail, Context};
use base64::{engine::general_purpose::STANDARD, Engine};

use crate::error::{AppError, AppResult};

#[derive(Clone)]
pub struct SecretBox {
    cipher: Aes256Gcm,
}

pub struct Sealed {
    pub ciphertext: Vec<u8>,
    pub nonce: Vec<u8>,
}

impl SecretBox {
    /// Parses a base64-encoded 32-byte key (`openssl rand -base64 32`).
    pub fn from_base64(encoded: &str) -> anyhow::Result<Self> {
        let raw = STANDARD
            .decode(encoded.trim())
            .context("SECRETS_KEY must be base64 (openssl rand -base64 32)")?;
        if raw.len() != 32 {
            bail!("SECRETS_KEY must decode to 32 bytes, got {}", raw.len());
        }
        Ok(Self {
            cipher: Aes256Gcm::new(Key::<Aes256Gcm>::from_slice(&raw)),
        })
    }

    pub fn seal(&self, plaintext: &str) -> AppResult<Sealed> {
        let nonce = Aes256Gcm::generate_nonce(&mut OsRng);
        let ciphertext = self
            .cipher
            .encrypt(&nonce, plaintext.as_bytes())
            .map_err(|_| AppError::Internal(anyhow::anyhow!("encryption failed")))?;
        Ok(Sealed {
            ciphertext,
            nonce: nonce.to_vec(),
        })
    }

    pub fn open(&self, ciphertext: &[u8], nonce: &[u8]) -> AppResult<String> {
        if nonce.len() != 12 {
            return Err(AppError::Internal(anyhow::anyhow!("invalid nonce length")));
        }
        let plain = self
            .cipher
            .decrypt(Nonce::from_slice(nonce), ciphertext)
            .map_err(|_| {
                AppError::Internal(anyhow::anyhow!(
                    "cannot decrypt a stored key (was SECRETS_KEY changed?)"
                ))
            })?;
        String::from_utf8(plain).map_err(|e| AppError::Internal(e.into()))
    }
}

/// "••••1a2b": enough to recognise a key without revealing it.
pub fn hint(key: &str) -> String {
    let tail: String = key
        .chars()
        .rev()
        .take(4)
        .collect::<Vec<_>>()
        .into_iter()
        .rev()
        .collect();
    format!("••••{tail}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trip_and_tamper_detection() {
        let key = STANDARD.encode([7u8; 32]);
        let boxed = SecretBox::from_base64(&key).unwrap();
        let sealed = boxed.seal("kie-secret-123").unwrap();
        assert_eq!(
            boxed.open(&sealed.ciphertext, &sealed.nonce).unwrap(),
            "kie-secret-123"
        );
        let mut bad = sealed.ciphertext.clone();
        bad[0] ^= 1;
        assert!(boxed.open(&bad, &sealed.nonce).is_err());
        assert!(SecretBox::from_base64("c2hvcnQ=").is_err());
        assert_eq!(hint("abcdef123456"), "••••3456");
    }
}
