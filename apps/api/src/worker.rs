//! Background worker: polls running generation jobs, then copies results
//! into our storage as project media (provider URLs expire after ~14 days).

use std::time::Duration;

use futures::TryStreamExt;
use uuid::Uuid;

use crate::{
    adapters::ai::{ProviderError, TaskState},
    error::{AppError, AppResult},
    modules::{billing, generations, media, projects, sessions},
    state::AppState,
};

/// Give up on a job after this long.
const JOB_TIMEOUT: chrono::Duration = chrono::Duration::minutes(45);
const MAX_RESULT_BYTES: u64 = 500 * 1024 * 1024;

pub fn spawn(state: AppState) -> tokio::task::JoinHandle<()> {
    tokio::spawn(async move {
        let mut ticks: u64 = 0;
        loop {
            if let Err(e) = run_once(&state).await {
                tracing::error!(error = ?e, "generation worker iteration failed");
            }
            ticks += 1;
            // Housekeeping roughly every hour (at the default 5 s interval).
            if ticks.is_multiple_of(720) {
                match sessions::purge_expired(&state.db).await {
                    Ok(n) if n > 0 => tracing::info!(removed = n, "purged expired sessions/tokens"),
                    Err(e) => tracing::warn!(error = ?e, "session purge failed"),
                    _ => {}
                }
            }
            tokio::time::sleep(state.config.generation_poll_interval).await;
        }
    })
}

/// Processes every job that is due. Public so tests can drive it.
pub async fn run_once(state: &AppState) -> AppResult<usize> {
    let jobs = generations::claim_due(&state.db, 10).await?;
    let count = jobs.len();
    for job in jobs {
        let id = job.id;
        if let Err(e) = process(state, job).await {
            tracing::error!(error = ?e, job_id = %id, "generation job processing failed");
            let _ =
                generations::mark_failed(&state.db, id, "internal error while processing results")
                    .await;
        }
    }
    Ok(count)
}

async fn process(state: &AppState, job: generations::PendingJob) -> AppResult<()> {
    if chrono::Utc::now() - job.created_at > JOB_TIMEOUT {
        return generations::mark_failed(&state.db, job.id, "timed out waiting for the provider")
            .await;
    }

    let api_key = match job_key(state, &job).await {
        Ok(key) => key,
        Err(reason) => return generations::mark_failed(&state.db, job.id, reason).await,
    };
    match state.ai.status(&api_key, &job.provider_task_id).await {
        Ok(TaskState::Pending) => {
            generations::schedule_next_poll(&state.db, job.id, backoff(state, job.attempts)).await
        }
        Ok(TaskState::Failed { reason }) => {
            generations::mark_failed(&state.db, job.id, &reason).await
        }
        Ok(TaskState::Succeeded { urls, credits }) => {
            store_results(state, &job, &urls, credits).await
        }
        Err(ProviderError::NotFound) => {
            generations::mark_failed(&state.db, job.id, "the provider no longer knows this task")
                .await
        }
        Err(e) => {
            // Transient provider error: retry later.
            tracing::warn!(error = %e, job_id = %job.id, "provider status check failed; will retry");
            generations::schedule_next_poll(&state.db, job.id, backoff(state, job.attempts + 3))
                .await
        }
    }
}

/// Starts at the configured interval and doubles up to 30 s.
fn backoff(state: &AppState, attempts: i32) -> Duration {
    let base = state.config.generation_poll_interval;
    let factor = 2u32.saturating_pow(attempts.clamp(0, 5) as u32 / 2);
    (base * factor).min(Duration::from_secs(30))
}

/// Decrypts the key paying for a job; the error is the reason to fail it.
async fn job_key(state: &AppState, job: &generations::PendingJob) -> Result<String, &'static str> {
    let secrets = state
        .secrets
        .as_ref()
        .ok_or("SECRETS_KEY is not configured on the server")?;
    let key_id = job
        .key_id
        .ok_or("the API key paying for this job was removed")?;
    match billing::key_secret(&state.db, key_id).await {
        Ok(Some((ciphertext, nonce))) => secrets
            .open(&ciphertext, &nonce)
            .map_err(|_| "the stored API key cannot be decrypted"),
        Ok(None) => Err("the API key paying for this job was removed"),
        Err(_) => Err("internal error while reading the API key"),
    }
}

async fn store_results(
    state: &AppState,
    job: &generations::PendingJob,
    urls: &[String],
    credits: Option<f64>,
) -> AppResult<()> {
    let Some(project_id) = job.project_id else {
        return generations::mark_failed(&state.db, job.id, "the project was deleted").await;
    };
    let mut stored = Vec::new();
    for (index, url) in urls.iter().enumerate() {
        match download(state, job, project_id, index, url).await {
            Ok(media_id) => stored.push(media_id),
            Err(e) => {
                tracing::error!(error = ?e, job_id = %job.id, url, "could not store generation result");
            }
        }
    }
    if stored.is_empty() {
        return generations::mark_failed(&state.db, job.id, "results could not be downloaded")
            .await;
    }
    projects::touch(&state.db, project_id).await?;
    generations::mark_succeeded(&state.db, job.id, credits).await
}

async fn download(
    state: &AppState,
    job: &generations::PendingJob,
    project_id: Uuid,
    index: usize,
    url: &str,
) -> AppResult<Uuid> {
    let parsed = url::Url::parse(url).map_err(|e| AppError::Internal(e.into()))?;
    if parsed.scheme() != "https" && parsed.scheme() != "http" {
        return Err(AppError::Internal(anyhow::anyhow!(
            "refusing non-http result URL"
        )));
    }
    let response = state
        .http
        .get(parsed)
        .send()
        .await
        .and_then(|r| r.error_for_status())
        .map_err(|e| AppError::Internal(e.into()))?;

    let content_type = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .map(|v| {
            v.split(';')
                .next()
                .unwrap_or("")
                .trim()
                .to_ascii_lowercase()
        })
        .filter(|ct| media::kind_for_content_type(ct).is_some())
        .unwrap_or_else(|| guess_content_type(url, &job.kind).to_owned());
    let kind = media::kind_for_content_type(&content_type).unwrap_or("image");

    let id = Uuid::new_v4();
    let key = id.to_string();
    let size = state
        .storage
        .put_stream(
            &key,
            response.bytes_stream().map_err(|e| e.to_string()),
            MAX_RESULT_BYTES,
        )
        .await?;

    let filename = format!(
        "{}-{}.{}",
        job.model,
        index + 1,
        media::extension_for(&content_type)
    );
    let inserted = media::insert(
        &state.db,
        media::NewMedia {
            id,
            project_id,
            owner_id: job.owner_id,
            kind,
            source: "generation",
            generation_job_id: Some(job.id),
            original_filename: &filename,
            content_type: &content_type,
            size_bytes: size as i64,
            storage_key: &key,
        },
    )
    .await;
    if let Err(e) = inserted {
        state.storage.delete_many([key]).await;
        return Err(e);
    }
    Ok(id)
}

fn guess_content_type(url: &str, kind: &str) -> &'static str {
    let path = url
        .split(['?', '#'])
        .next()
        .unwrap_or("")
        .to_ascii_lowercase();
    match path.rsplit('.').next().unwrap_or("") {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        "mov" => "video/quicktime",
        _ if kind == "video" => "video/mp4",
        _ => "image/png",
    }
}
