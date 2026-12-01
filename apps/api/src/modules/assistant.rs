//! Language-model tasks for GraphLabs: the AI Studio prompt assistant and the
//! Battle Prompt proximity score. Both go through `adapters::llm`; there is no
//! offline imitation.

use serde::Deserialize;
use serde_json::json;

use crate::{
    adapters::llm::{LanguageModel, LlmRequest, Role},
    error::{AppError, AppResult},
    modules::chat::ChatMessage,
};

/// Earlier turns sent back to the model with each new message.
pub const HISTORY_TURNS: usize = 12;

const ASSISTANT_SYSTEM: &str = "Tu es l'assistant de prompt de GraphLabs, un studio de génération \
d'images et de vidéos par IA utilisé par des étudiant·es et des créatif·ves. Tu aides à écrire des \
prompts de génération précis : sujet, composition et cadrage, lumière, matières, palette, style, \
et pour la vidéo le mouvement de caméra. Réponds en français, en 2 à 5 phrases concrètes, sans \
flatterie. Donne aussi, dans `suggestedPrompt`, un prompt complet prêt à coller dans un nœud de \
texte (une seule phrase descriptive, sans guillemets ni explication). Si la demande n'a rien à \
voir avec la création visuelle, réponds brièvement et laisse `suggestedPrompt` vide.";

const SCORE_SYSTEM: &str = "Tu arbitres un jeu pédagogique : des étudiant·es voient une image \
générée par IA et doivent retrouver le prompt qui l'a produite. Compare le prompt proposé au \
prompt de référence sur le sens (sujet, lumière, matières, palette, cadrage, style), pas sur les \
mots exacts : des synonymes ou une autre langue comptent comme justes. Donne un score entier de \
0 à 100 et un retour d'une ou deux phrases en français, bienveillant et précis, qui dit ce qui \
est bien vu et ce qui manque, sans révéler le prompt de référence mot pour mot.";

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AssistantReply {
    pub reply: String,
    pub suggested_prompt: String,
}

#[derive(Debug, Deserialize)]
pub struct GuessScore {
    pub score: i32,
    pub feedback: String,
}

fn bad_json() -> AppError {
    AppError::Provider {
        code: "llm_bad_response",
        message: "réponse du modèle illisible, réessayez".into(),
    }
}

/// Answers the latest user message, given the earlier conversation (oldest
/// first, the new message excluded) and the prompt currently on the canvas.
pub async fn reply(
    llm: &dyn LanguageModel,
    history: &[ChatMessage],
    message: &str,
    canvas_prompt: Option<&str>,
) -> AppResult<AssistantReply> {
    let mut messages: Vec<(Role, String)> = history
        .iter()
        .rev()
        .take(HISTORY_TURNS)
        .rev()
        .map(|m| {
            let role = if m.role == "assistant" {
                Role::Assistant
            } else {
                Role::User
            };
            (role, m.content.clone())
        })
        .collect();
    // The API expects the conversation to start with a user turn.
    while messages.first().is_some_and(|(r, _)| *r == Role::Assistant) {
        messages.remove(0);
    }
    let text = match canvas_prompt.map(str::trim).filter(|p| !p.is_empty()) {
        Some(p) => format!("{message}\n\n(Prompt actuel sur le canevas : « {p} »)"),
        None => message.to_owned(),
    };
    messages.push((Role::User, text));

    let raw = llm
        .complete(LlmRequest {
            system: ASSISTANT_SYSTEM.into(),
            messages,
            max_tokens: 2000,
            effort: Some("low"),
            json_schema: Some(json!({
                "type": "object",
                "properties": {
                    "reply": { "type": "string" },
                    "suggestedPrompt": { "type": "string" }
                },
                "required": ["reply", "suggestedPrompt"],
                "additionalProperties": false
            })),
        })
        .await?;
    let parsed: AssistantReply = serde_json::from_str(&raw).map_err(|_| bad_json())?;
    if parsed.reply.trim().is_empty() {
        return Err(bad_json());
    }
    Ok(parsed)
}

/// Scores a guessed prompt against the hidden reference prompt.
pub async fn score_guess(
    llm: &dyn LanguageModel,
    target: &str,
    guess: &str,
) -> AppResult<GuessScore> {
    let raw = llm
        .complete(LlmRequest {
            system: SCORE_SYSTEM.into(),
            messages: vec![(
                Role::User,
                format!("Prompt de référence : {target}\n\nPrompt proposé : {guess}"),
            )],
            max_tokens: 1000,
            effort: Some("low"),
            json_schema: Some(json!({
                "type": "object",
                "properties": {
                    "score": { "type": "integer" },
                    "feedback": { "type": "string" }
                },
                "required": ["score", "feedback"],
                "additionalProperties": false
            })),
        })
        .await?;
    let mut parsed: GuessScore = serde_json::from_str(&raw).map_err(|_| bad_json())?;
    parsed.score = parsed.score.clamp(0, 100);
    Ok(parsed)
}
