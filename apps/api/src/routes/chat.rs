use axum::{
    extract::{Query, State},
    http::StatusCode,
};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::{
    auth::AuthUser,
    error::{AppError, AppResult},
    extract::Json,
    modules::{assistant, chat, projects, validation},
    rate_limit::ClientIp,
    state::AppState,
};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatQuery {
    project_id: Option<Uuid>,
}

/// `GET /api/v1/chat/messages`
pub async fn list(
    State(state): State<AppState>,
    auth: AuthUser,
    Query(q): Query<ChatQuery>,
) -> AppResult<Json<Vec<chat::ChatMessage>>> {
    if let Some(pid) = q.project_id {
        projects::ensure_owned(&state.db, auth.id, pid).await?;
    }
    Ok(Json(chat::list(&state.db, auth.id, q.project_id).await?))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SendChatBody {
    project_id: Option<Uuid>,
    content: String,
    context_prompt: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SendChatResponse {
    user_message: chat::ChatMessage,
    assistant_message: chat::ChatMessage,
}

/// `POST /api/v1/chat/messages`
/// Answered by the configured language model; 503 when none is configured.
pub async fn send(
    State(state): State<AppState>,
    auth: AuthUser,
    ClientIp(ip): ClientIp,
    Json(body): Json<SendChatBody>,
) -> AppResult<(StatusCode, Json<SendChatResponse>)> {
    let llm = state.llm.clone().ok_or_else(|| {
        AppError::ServiceUnavailable(
            "l'assistant de prompt n'est pas disponible : aucun modèle de langage n'est configuré"
                .into(),
        )
    })?;
    state.llm_limiter.check("chat", ip)?;
    if let Some(pid) = body.project_id {
        projects::ensure_owned(&state.db, auth.id, pid).await?;
    }
    let content = validation::text("content", &body.content, 1, 2000)?;
    let context = body
        .context_prompt
        .as_deref()
        .map(|c| validation::text("contextPrompt", c, 0, 4000))
        .transpose()?;

    // Answer first: a failed call stores nothing, so the user can simply retry.
    let history = chat::list(&state.db, auth.id, body.project_id).await?;
    let answer = assistant::reply(llm.as_ref(), &history, &content, context.as_deref()).await?;

    let user_message =
        chat::insert(&state.db, auth.id, body.project_id, "user", &content, None).await?;
    let suggested = answer.suggested_prompt.trim();
    let assistant_message = chat::insert(
        &state.db,
        auth.id,
        body.project_id,
        "assistant",
        answer.reply.trim(),
        (!suggested.is_empty()).then_some(suggested),
    )
    .await?;

    Ok((
        StatusCode::CREATED,
        Json(SendChatResponse {
            user_message,
            assistant_message,
        }),
    ))
}

/// `DELETE /api/v1/chat/messages`
pub async fn clear(
    State(state): State<AppState>,
    auth: AuthUser,
    Query(q): Query<ChatQuery>,
) -> AppResult<StatusCode> {
    if let Some(pid) = q.project_id {
        projects::ensure_owned(&state.db, auth.id, pid).await?;
    }
    chat::clear(&state.db, auth.id, q.project_id).await?;
    Ok(StatusCode::NO_CONTENT)
}
