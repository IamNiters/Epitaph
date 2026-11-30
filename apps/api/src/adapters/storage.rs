//! Media storage behind one interface: local filesystem or S3-compatible
//! (AWS S3, MinIO, Cloudflare R2...). Selected with `STORAGE_BACKEND`.

use std::sync::Arc;

use anyhow::Context;
use bytes::Bytes;
use futures::{stream::BoxStream, Stream, StreamExt, TryStreamExt};
use object_store::{
    aws::AmazonS3Builder, buffered::BufWriter, local::LocalFileSystem, path::Path as ObjectPath,
    ObjectStore,
};
use tokio::io::AsyncWriteExt;

use crate::{
    config::StorageConfig,
    error::{AppError, AppResult},
};

pub struct Storage {
    store: Arc<dyn ObjectStore>,
    backend: &'static str,
}

impl Storage {
    pub async fn from_config(config: &StorageConfig) -> anyhow::Result<Self> {
        match config {
            StorageConfig::Local { dir } => {
                tokio::fs::create_dir_all(dir).await.with_context(|| {
                    format!("cannot create storage directory {}", dir.display())
                })?;
                let store = LocalFileSystem::new_with_prefix(dir)
                    .with_context(|| format!("invalid storage directory {}", dir.display()))?;
                tracing::info!(dir = %dir.display(), "media storage: local filesystem");
                Ok(Self {
                    store: Arc::new(store),
                    backend: "local",
                })
            }
            StorageConfig::S3 {
                endpoint,
                bucket,
                region,
                access_key_id,
                secret_access_key,
                allow_http,
            } => {
                let mut builder = AmazonS3Builder::new()
                    .with_bucket_name(bucket)
                    .with_region(region)
                    .with_access_key_id(access_key_id)
                    .with_secret_access_key(secret_access_key)
                    .with_allow_http(*allow_http);
                if let Some(endpoint) = endpoint {
                    builder = builder.with_endpoint(endpoint);
                }
                let store = builder.build().context("invalid S3 configuration")?;
                tracing::info!(bucket, endpoint = ?endpoint, "media storage: S3");
                Ok(Self {
                    store: Arc::new(store),
                    backend: "s3",
                })
            }
        }
    }

    pub fn backend(&self) -> &'static str {
        self.backend
    }

    fn path(key: &str) -> AppResult<ObjectPath> {
        // Keys are generated server-side (UUIDs); reject anything else defensively.
        if key.is_empty() || !key.chars().all(|c| c.is_ascii_hexdigit() || c == '-') {
            return Err(AppError::NotFound);
        }
        Ok(ObjectPath::from(format!("media/{key}")))
    }

    /// Streams `chunks` into storage, enforcing `max_bytes`. Returns the size
    /// written. Nothing is left behind on failure.
    pub async fn put_stream<S, E>(&self, key: &str, chunks: S, max_bytes: u64) -> AppResult<u64>
    where
        S: Stream<Item = Result<Bytes, E>> + Unpin,
        E: std::fmt::Display,
    {
        let path = Self::path(key)?;
        let mut writer = BufWriter::new(self.store.clone(), path);
        match write_all(&mut writer, chunks, max_bytes).await {
            Ok(size) => Ok(size),
            Err(e) => {
                let _ = writer.abort().await;
                Err(e)
            }
        }
    }

    pub async fn get_stream(
        &self,
        key: &str,
    ) -> AppResult<BoxStream<'static, Result<Bytes, object_store::Error>>> {
        let path = Self::path(key)?;
        match self.store.get(&path).await {
            Ok(result) => Ok(result.into_stream()),
            Err(object_store::Error::NotFound { .. }) => Err(AppError::NotFound),
            Err(e) => Err(AppError::Internal(e.into())),
        }
    }

    pub async fn delete(&self, key: &str) -> AppResult<()> {
        let path = Self::path(key)?;
        match self.store.delete(&path).await {
            Ok(()) | Err(object_store::Error::NotFound { .. }) => Ok(()),
            Err(e) => Err(AppError::Internal(e.into())),
        }
    }

    /// Best-effort removal used after database deletes.
    pub async fn delete_many(&self, keys: impl IntoIterator<Item = String>) {
        for key in keys {
            if let Err(e) = self.delete(&key).await {
                tracing::warn!(error = ?e, key, "could not remove stored media");
            }
        }
    }

    /// Cheap connectivity check for `/health`.
    pub async fn check(&self) -> bool {
        self.store
            .list(Some(&ObjectPath::from("media")))
            .take(1)
            .try_collect::<Vec<_>>()
            .await
            .is_ok()
    }
}

async fn write_all<S, E>(writer: &mut BufWriter, mut chunks: S, max_bytes: u64) -> AppResult<u64>
where
    S: Stream<Item = Result<Bytes, E>> + Unpin,
    E: std::fmt::Display,
{
    let mut written: u64 = 0;
    while let Some(chunk) = chunks.next().await {
        let chunk =
            chunk.map_err(|e| AppError::Validation(format!("invalid upload stream: {e}")))?;
        written += chunk.len() as u64;
        if written > max_bytes {
            return Err(AppError::PayloadTooLarge(format!(
                "file exceeds the {} MB limit",
                max_bytes / (1024 * 1024)
            )));
        }
        writer
            .write_all(&chunk)
            .await
            .map_err(|e| AppError::Internal(e.into()))?;
    }
    writer
        .shutdown()
        .await
        .map_err(|e| AppError::Internal(e.into()))?;
    Ok(written)
}
