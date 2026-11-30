use std::path::{Path, PathBuf};

use anyhow::Context;
use axum::extract::multipart::Field;
use tokio::{fs, io::AsyncWriteExt};

use crate::error::{AppError, AppResult};

/// Local filesystem media storage. Intended for local development; an
/// S3-compatible adapter can replace it behind the same methods later.
pub struct LocalStorage {
    root: PathBuf,
}

impl LocalStorage {
    pub async fn new(root: PathBuf) -> anyhow::Result<Self> {
        fs::create_dir_all(&root)
            .await
            .with_context(|| format!("cannot create storage directory {}", root.display()))?;
        Ok(Self { root })
    }

    fn path_for(&self, key: &str) -> AppResult<PathBuf> {
        // Keys are generated server-side (UUIDs); reject anything else defensively.
        if key.is_empty() || !key.chars().all(|c| c.is_ascii_hexdigit() || c == '-') {
            return Err(AppError::NotFound);
        }
        Ok(self.root.join(key))
    }

    /// Streams a multipart field to disk, enforcing `max_bytes`.
    /// Returns the number of bytes written. The partial file is removed on failure.
    pub async fn write_field(
        &self,
        key: &str,
        field: &mut Field<'_>,
        max_bytes: usize,
    ) -> AppResult<u64> {
        let path = self.path_for(key)?;
        let result = write_stream(&path, field, max_bytes).await;
        if result.is_err() {
            let _ = fs::remove_file(&path).await;
        }
        result
    }

    pub async fn open(&self, key: &str) -> AppResult<fs::File> {
        let path = self.path_for(key)?;
        fs::File::open(&path).await.map_err(|e| match e.kind() {
            std::io::ErrorKind::NotFound => AppError::NotFound,
            _ => AppError::Internal(e.into()),
        })
    }

    pub async fn delete(&self, key: &str) -> AppResult<()> {
        let path = self.path_for(key)?;
        match fs::remove_file(&path).await {
            Ok(()) => Ok(()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(e) => Err(AppError::Internal(e.into())),
        }
    }

    pub fn root(&self) -> &Path {
        &self.root
    }
}

async fn write_stream(path: &Path, field: &mut Field<'_>, max_bytes: usize) -> AppResult<u64> {
    let mut file = fs::File::create(path)
        .await
        .map_err(|e| AppError::Internal(e.into()))?;
    let mut written: u64 = 0;

    while let Some(chunk) = field
        .chunk()
        .await
        .map_err(|e| AppError::Validation(format!("invalid upload stream: {e}")))?
    {
        written += chunk.len() as u64;
        if written > max_bytes as u64 {
            return Err(AppError::PayloadTooLarge(format!(
                "file exceeds the {} MB limit",
                max_bytes / (1024 * 1024)
            )));
        }
        file.write_all(&chunk)
            .await
            .map_err(|e| AppError::Internal(e.into()))?;
    }
    file.flush()
        .await
        .map_err(|e| AppError::Internal(e.into()))?;
    Ok(written)
}
