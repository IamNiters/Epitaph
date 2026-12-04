use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Query, State,
    },
    http::HeaderMap,
    response::Response,
};
use futures::{SinkExt, StreamExt};
use serde::Deserialize;
use serde_json::{json, Value};
use uuid::Uuid;

use crate::{
    auth::{origin_allowed, AuthUser},
    error::{AppError, AppResult},
    extract::Path,
    modules::{
        collaborators,
        live::{color_for, Event, Peer},
        supervision, users, workflows,
    },
    state::AppState,
};

/// Largest relayed message (a graph patch).
const MAX_MESSAGE_BYTES: usize = 512 * 1024;

#[derive(Deserialize)]
pub struct LiveQuery {
    #[serde(default)]
    invisible: bool,
}

/// `GET /api/v1/live/workflows/{id}` — WebSocket joining a workflow's live
/// room. Open to the workflow's owner, their supervisors and invited
/// classmates (`viewer`: read-only, `editor`). Supervisors may join invisibly
/// (`?invisible=true`), which hides them and makes them read-only.
pub async fn workflow(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: HeaderMap,
    Path(workflow_id): Path<Uuid>,
    Query(q): Query<LiveQuery>,
    ws: WebSocketUpgrade,
) -> AppResult<Response> {
    // Cookies travel with cross-site WebSocket handshakes: check the origin.
    if headers.contains_key(axum::http::header::ORIGIN) && !origin_allowed(&state, &headers) {
        return Err(AppError::Forbidden("origin not allowed".into()));
    }
    let owner = workflows::owner_of(&state.db, auth.id, workflow_id).await?;
    let role = if owner == auth.id {
        "owner"
    } else if supervision::supervises(&state.db, auth.id, owner).await? {
        "supervisor"
    } else {
        match collaborators::role_of(&state.db, auth.id, workflow_id)
            .await?
            .as_deref()
        {
            Some("editor") => "editor",
            Some(_) => "viewer",
            None => return Err(AppError::NotFound),
        }
    };
    let user = users::find(&state.db, auth.id).await?;
    let peer = Peer {
        conn_id: Uuid::new_v4(),
        user_id: auth.id,
        name: user.display_name,
        role,
        color: color_for(auth.id),
        invisible: role == "supervisor" && q.invisible,
    };
    Ok(ws
        .max_message_size(MAX_MESSAGE_BYTES)
        .on_upgrade(move |socket| run(state, socket, workflow_id, peer)))
}

async fn run(state: AppState, socket: WebSocket, room: Uuid, mut me: Peer) {
    let hub = state.live.clone();
    let (mut sink, mut stream) = socket.split();
    let mut rx = hub.join(room, me.clone());
    let welcome = json!({ "t": "welcome", "you": me }).to_string();
    if sink.send(Message::Text(welcome.into())).await.is_err() {
        hub.leave(room, me.conn_id);
        return;
    }

    loop {
        tokio::select! {
            incoming = stream.next() => {
                let text = match incoming {
                    Some(Ok(Message::Text(text))) => text,
                    Some(Ok(Message::Close(_))) | None | Some(Err(_)) => break,
                    Some(Ok(_)) => continue,
                };
                let Ok(mut msg) = serde_json::from_str::<Value>(&text) else { continue };
                match msg["t"].as_str() {
                    Some("visibility") if me.role == "supervisor" => {
                        me.invisible = msg["invisible"].as_bool().unwrap_or(false);
                        hub.set_invisible(room, me.conn_id, me.invisible);
                    }
                    // Invisible supervisors only watch; invited viewers do not edit.
                    Some("cursor" | "select") if !me.invisible => {
                        msg["connId"] = json!(me.conn_id);
                        hub.relay(room, me.conn_id, msg.to_string());
                    }
                    Some("patch") if !me.invisible && me.role != "viewer" => {
                        msg["connId"] = json!(me.conn_id);
                        hub.relay(room, me.conn_id, msg.to_string());
                    }
                    _ => {}
                }
            }
            event = rx.recv() => {
                let out = match event {
                    Ok(Event::Presence) => {
                        json!({ "t": "presence", "peers": hub.peers_for(room, &me) }).to_string()
                    }
                    Ok(Event::Relay { from, payload }) if from != me.conn_id => payload.to_string(),
                    Ok(Event::Relay { .. }) => continue,
                    Ok(Event::Access(user))
                        if matches!(me.role, "editor" | "viewer")
                            && user.is_none_or(|u| u == me.user_id) =>
                    {
                        let _ = sink
                            .send(Message::Text(json!({ "t": "access" }).to_string().into()))
                            .await;
                        break;
                    }
                    Ok(Event::Access(_)) => continue,
                    Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => {
                        // Missed patches: ask the client to reload the graph.
                        json!({ "t": "resync" }).to_string()
                    }
                    Err(tokio::sync::broadcast::error::RecvError::Closed) => break,
                };
                if sink.send(Message::Text(out.into())).await.is_err() {
                    break;
                }
            }
        }
    }
    hub.leave(room, me.conn_id);
}
