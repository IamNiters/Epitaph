use axum::{
    extract::{Query, State},
    http::StatusCode,
};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use uuid::Uuid;

use crate::{
    adapters::ai::GenerationRequest,
    auth::AuthUser,
    error::{AppError, AppResult},
    extract::{Json, Path},
    modules::{
        billing::{self, Scope, ScopeKind},
        catalog, education, generations, media, media_links, projects, validation,
    },
    state::AppState,
};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateBody {
    model: String,
    #[serde(default)]
    prompt: String,
    project_id: Uuid,
    options: Option<Map<String, Value>>,
    /// Input images: ids of the caller's image media (see the model's
    /// `imageInputs` in the catalog). Sent to the provider as signed links.
    #[serde(default)]
    input_media_ids: Vec<Uuid>,
    reference_video_media_id: Option<Uuid>,
    /// Payment source from `GET /billing/sources`; defaults to the first one
    /// (own key, then classes, then organizations).
    billing: Option<BillingChoice>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BillingChoice {
    scope: ScopeKind,
    scope_id: Option<Uuid>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JobView {
    #[serde(flatten)]
    job: generations::GenerationJob,
    /// Media produced by the job (empty until it succeeds).
    outputs: Vec<media::Media>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GenerationPermissions {
    video_generation_blocked: bool,
}

pub async fn permissions(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<GenerationPermissions>> {
    Ok(Json(GenerationPermissions {
        video_generation_blocked: education::video_generation_blocked(&state.db, auth.id).await?,
    }))
}

/// `POST /api/v1/generations` — submits to the provider and returns
/// `202` with a `running` job. Poll `GET /generations/{id}` until
/// `succeeded` (outputs are then in the project's media) or `failed`.
pub async fn create(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(body): Json<CreateBody>,
) -> AppResult<(StatusCode, Json<JobView>)> {
    let model = catalog::find(&body.model)
        .ok_or_else(|| AppError::Validation(format!("unknown model '{}'", body.model)))?;
    if model.kind == "video" && education::video_generation_blocked(&state.db, auth.id).await? {
        return Err(AppError::VideoGenerationBlocked);
    }
    let prompt = validation::text(
        "prompt",
        &body.prompt,
        usize::from(model.prompt_required),
        if model.requires_reference_video() {
            2500
        } else {
            4000
        },
    )?;
    let mut options = catalog::resolve_options(model, body.options.as_ref())?;
    let inputs = model.image_inputs;
    if body.input_media_ids.len() < inputs.min || body.input_media_ids.len() > inputs.max {
        return Err(AppError::Validation(if inputs.max == 0 {
            format!("model '{}' takes no input image", model.id)
        } else {
            format!(
                "model '{}' takes {} to {} input image(s)",
                model.id, inputs.min, inputs.max
            )
        }));
    }
    for id in &body.input_media_ids {
        let m = media::find_readable(&state.db, auth.id, *id).await?;
        if m.kind != "image" {
            return Err(AppError::Validation("input media must be images".into()));
        }
    }
    if model.requires_reference_video() != body.reference_video_media_id.is_some() {
        return Err(AppError::Validation(if model.requires_reference_video() {
            "Ce modèle exige une vidéo de référence.".into()
        } else {
            "Ce modèle ne prend pas de vidéo de référence.".into()
        }));
    }
    if let Some(id) = body.reference_video_media_id {
        let m = media::find_readable(&state.db, auth.id, id).await?;
        if m.kind != "video"
            || !matches!(m.content_type.as_str(), "video/mp4" | "video/quicktime")
            || m.size_bytes > 100_000_000
        {
            return Err(AppError::Validation(
                "La vidéo de référence doit être un fichier MP4 ou MOV de 100 Mo maximum.".into(),
            ));
        }
        options.insert("referenceVideoMediaId".into(), id.to_string());
    }
    if !body.input_media_ids.is_empty() {
        // Kept on the job so the studio can show which images were used.
        options.insert(
            "inputMediaIds".into(),
            body.input_media_ids
                .iter()
                .map(Uuid::to_string)
                .collect::<Vec<_>>()
                .join(","),
        );
    }
    projects::ensure_owned(&state.db, auth.id, body.project_id).await?;

    if !state.ai.supports(model.id) {
        return Err(AppError::ServiceUnavailable(
            "AI generation is not available for this model".into(),
        ));
    }
    let provider = state.ai.name();
    let secrets = state.secrets.as_ref().ok_or_else(|| {
        AppError::ServiceUnavailable(
            "AI generation is not available: SECRETS_KEY is not configured on the server".into(),
        )
    })?;

    // Payment source: the requested one if the caller may use it, else the
    // first available. No key at all means no generation (nothing is paid
    // by the server).
    let scope = match body.billing {
        Some(choice) => {
            let scope = Scope {
                kind: choice.scope,
                id: match choice.scope {
                    ScopeKind::User => auth.id,
                    _ => choice.scope_id.ok_or_else(|| {
                        AppError::Validation("billing.scopeId is required".into())
                    })?,
                },
            };
            if !billing::may_use(&state.db, scope, auth.id).await? {
                return Err(AppError::Forbidden(
                    "vous ne pouvez pas utiliser cette source de paiement".into(),
                ));
            }
            scope
        }
        None => {
            let first = billing::sources(&state.db, auth.id)
                .await?
                .into_iter()
                .next();
            let Some(source) = first else {
                return Err(AppError::ServiceUnavailable(
                    "aucune clé API KIE : ajoutez la vôtre dans les paramètres, ou demandez-en une à votre classe ou établissement".into(),
                ));
            };
            Scope {
                kind: match source.scope {
                    "user" => ScopeKind::User,
                    "class" => ScopeKind::Class,
                    _ => ScopeKind::Organization,
                },
                id: source.scope_id,
            }
        }
    };
    let estimate = catalog::estimated_credits(model.id, &options, body.input_media_ids.len());

    // Budget check and job insert in one transaction (the key row is locked).
    let mut tx = state.db.begin().await?;
    let key = billing::lock_and_check(&mut tx, scope, auth.id, estimate).await?;
    let job_id = generations::insert(
        &mut *tx,
        generations::NewJob {
            billing: scope,
            key_id: key.id,
            credits_estimated: estimate,
            owner: auth.id,
            project_id: body.project_id,
            kind: model.kind,
            model: model.id,
            prompt: &prompt,
            options: serde_json::to_value(&options).map_err(anyhow::Error::from)?,
            provider,
        },
    )
    .await?;
    tx.commit().await?;
    let api_key = secrets.open(&key.ciphertext, &key.nonce)?;

    let image_urls = body
        .input_media_ids
        .iter()
        .map(|id| media_links::signed_url(secrets, &state.config.public_app_url, *id))
        .collect();
    let request = GenerationRequest {
        model: model.id.to_owned(),
        prompt,
        options: options
            .into_iter()
            .filter(|(k, _)| !matches!(k.as_str(), "inputMediaIds" | "referenceVideoMediaId"))
            .collect(),
        image_urls,
        reference_video_url: body
            .reference_video_media_id
            .map(|id| media_links::signed_url(secrets, &state.config.public_app_url, id)),
    };
    match state.ai.submit(&api_key, &request).await {
        Ok(task_id) => {
            generations::mark_submitted(
                &state.db,
                job_id,
                &task_id,
                state.config.generation_poll_interval,
            )
            .await?;
        }
        Err(e) => {
            generations::mark_failed(&state.db, job_id, &e.to_string()).await?;
            return Err(e.into());
        }
    }

    let job = generations::find(&state.db, auth.id, job_id).await?;
    Ok((
        StatusCode::ACCEPTED,
        Json(JobView {
            job,
            outputs: vec![],
        }),
    ))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListQuery {
    project_id: Option<Uuid>,
}

/// `GET /api/v1/generations?projectId=`
pub async fn list(
    State(state): State<AppState>,
    auth: AuthUser,
    Query(query): Query<ListQuery>,
) -> AppResult<Json<Vec<generations::GenerationJob>>> {
    Ok(Json(
        generations::list(&state.db, auth.id, query.project_id).await?,
    ))
}

/// `GET /api/v1/generations/{id}`
pub async fn get(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<JobView>> {
    let job = generations::find(&state.db, auth.id, id).await?;
    let outputs = media::list_for_job(&state.db, job.id).await?;
    Ok(Json(JobView { job, outputs }))
}
