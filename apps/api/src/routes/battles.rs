use axum::{extract::State, http::StatusCode};
use serde::Deserialize;
use uuid::Uuid;

use crate::{
    auth::AuthUser,
    error::{AppError, AppResult},
    extract::{Json, Path},
    modules::{assistant, battles, education, media, validation},
    rate_limit::ClientIp,
    state::AppState,
};

/// `GET /api/v1/classes/{id}/battles`
pub async fn list(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(class_id): Path<Uuid>,
) -> AppResult<Json<Vec<battles::BattleView>>> {
    education::require_class_member(&state.db, class_id, auth.id).await?;
    Ok(Json(
        battles::list_for_class(&state.db, class_id, auth.id).await?,
    ))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateBattleBody {
    mode: String,
    title: Option<String>,
    brief: Option<String>,
    challenger_a_id: Option<Uuid>,
    challenger_b_id: Option<Uuid>,
    preset_index: Option<usize>,
}

/// `POST /api/v1/classes/{id}/battles` — any class member can launch both modes.
pub async fn create(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(class_id): Path<Uuid>,
    Json(body): Json<CreateBattleBody>,
) -> AppResult<(StatusCode, Json<battles::BattleView>)> {
    education::require_class_member(&state.db, class_id, auth.id).await?;
    let mode = validation::one_of("mode", &body.mode, battles::MODES)?;
    for challenger in [body.challenger_a_id, body.challenger_b_id]
        .into_iter()
        .flatten()
    {
        if education::class_role(&state.db, class_id, challenger)
            .await?
            .is_none()
        {
            return Err(AppError::Validation(
                "les participants du duel doivent être membres de la classe".into(),
            ));
        }
    }

    // Deterministic-yet-varied pseudo-random preset index from UUID entropy.
    let pick = body
        .preset_index
        .unwrap_or_else(|| Uuid::new_v4().as_bytes()[0] as usize);

    let (title, target_prompt, target_image_url, brief) = if mode == "guess_prompt" {
        let preset = &battles::PRESET_CHALLENGES[pick % battles::PRESET_CHALLENGES.len()];
        let title = match body
            .title
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            Some(t) => validation::text("title", t, 2, 120)?,
            None => format!("Duel — {}", preset.title),
        };
        (
            title,
            Some(preset.target_prompt.to_owned()),
            Some(preset.image_url.to_owned()),
            None,
        )
    } else {
        let (preset_title, preset_brief) =
            battles::PRESET_BRIEFS[pick % battles::PRESET_BRIEFS.len()];
        let title = match body
            .title
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            Some(t) => validation::text("title", t, 2, 120)?,
            None => preset_title.to_owned(),
        };
        let brief = match body
            .brief
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            Some(b) => validation::text("brief", b, 6, 1200)?,
            None => preset_brief.to_owned(),
        };
        (title, None, None, Some(brief))
    };

    let battle = battles::create(
        &state.db,
        battles::NewBattle {
            class_id,
            created_by: auth.id,
            mode: &mode,
            title: &title,
            target_prompt: target_prompt.as_deref(),
            target_image_url: target_image_url.as_deref(),
            brief: brief.as_deref(),
            challenger_a_id: body.challenger_a_id,
            challenger_b_id: body.challenger_b_id,
        },
    )
    .await?;

    Ok((StatusCode::CREATED, Json(battle)))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubmitEntryBody {
    prompt: Option<String>,
    media_id: Option<Uuid>,
    image_url: Option<String>,
}

/// `POST /api/v1/battles/{id}/entries`
pub async fn submit_entry(
    State(state): State<AppState>,
    auth: AuthUser,
    ClientIp(ip): ClientIp,
    Path(battle_id): Path<Uuid>,
    Json(body): Json<SubmitEntryBody>,
) -> AppResult<(StatusCode, Json<battles::BattleView>)> {
    let class_id = battles::class_id_of(&state.db, battle_id).await?;
    education::require_class_member(&state.db, class_id, auth.id).await?;

    let prompt = body.prompt.as_deref().unwrap_or("").trim();
    if prompt.len() > 2000 {
        return Err(AppError::Validation(
            "prompt must be at most 2000 characters".into(),
        ));
    }
    if prompt.is_empty() && body.media_id.is_none() && body.image_url.is_none() {
        return Err(AppError::Validation(
            "renseignez un prompt ou choisissez une image".into(),
        ));
    }

    if let Some(mid) = body.media_id {
        // Ensure the media exists and is readable by the submitter.
        media::find_readable(&state.db, auth.id, mid).await?;
    }

    let safe_url = body
        .image_url
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| {
            if s.starts_with("/graphlab/") || s.starts_with("/api/v1/media/") {
                Ok(s.to_owned())
            } else {
                Err(AppError::Validation("imageUrl non autorisée".into()))
            }
        })
        .transpose()?;

    // "Guess the prompt" duels are scored by the language model when one is
    // configured. Without it (or if the call fails) the entry is saved
    // unscored and the class vote decides alone.
    let mut score = None;
    if let (Some(llm), Some(target)) = (
        state.llm.clone(),
        battles::guess_target(&state.db, battle_id).await?,
    ) {
        if !prompt.is_empty() && state.llm_limiter.check("battle_score", ip).is_ok() {
            match assistant::score_guess(llm.as_ref(), &target, prompt).await {
                Ok(s) => score = Some((s.score, s.feedback)),
                Err(e) => tracing::warn!(error = %e, "battle scoring failed"),
            }
        }
    }

    let updated = battles::upsert_entry(
        &state.db,
        battle_id,
        auth.id,
        prompt,
        body.media_id,
        safe_url.as_deref(),
        score,
    )
    .await?;
    Ok((StatusCode::CREATED, Json(updated)))
}

#[derive(Deserialize)]
pub struct StatusBody {
    status: String,
}

/// `PATCH /api/v1/battles/{id}/status`
pub async fn update_status(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(battle_id): Path<Uuid>,
    Json(body): Json<StatusBody>,
) -> AppResult<Json<battles::BattleView>> {
    let class_id = battles::class_id_of(&state.db, battle_id).await?;
    let role = education::require_class_member(&state.db, class_id, auth.id).await?;
    if role != "teacher" && battles::creator_of(&state.db, battle_id).await? != auth.id {
        return Err(AppError::Forbidden(
            "seul·e l'enseignant·e ou la personne qui a lancé la manche peut changer son statut"
                .into(),
        ));
    }
    let status = validation::one_of("status", &body.status, battles::STATUSES)?;
    Ok(Json(
        battles::set_status(&state.db, battle_id, auth.id, &status).await?,
    ))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VoteBody {
    entry_id: Uuid,
}

/// `POST /api/v1/battles/{id}/vote`
pub async fn vote(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(battle_id): Path<Uuid>,
    Json(body): Json<VoteBody>,
) -> AppResult<Json<battles::BattleView>> {
    let class_id = battles::class_id_of(&state.db, battle_id).await?;
    education::require_class_member(&state.db, class_id, auth.id).await?;
    Ok(Json(
        battles::cast_vote(&state.db, battle_id, auth.id, body.entry_id).await?,
    ))
}
