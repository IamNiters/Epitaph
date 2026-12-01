use axum::{
    extract::{Query, State},
    http::StatusCode,
};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::{
    auth::AuthUser,
    error::AppResult,
    extract::Json,
    modules::{chat, projects, validation},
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
pub async fn send(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(body): Json<SendChatBody>,
) -> AppResult<(StatusCode, Json<SendChatResponse>)> {
    if let Some(pid) = body.project_id {
        projects::ensure_owned(&state.db, auth.id, pid).await?;
    }
    let content = validation::text("content", &body.content, 1, 2000)?;
    let user_message =
        chat::insert(&state.db, auth.id, body.project_id, "user", &content, None).await?;

    let (reply_text, suggested) = chat::craft_reply(&content, body.context_prompt.as_deref());
    let assistant_message = chat::insert(
        &state.db,
        auth.id,
        body.project_id,
        "assistant",
        &reply_text,
        Some(&suggested),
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
