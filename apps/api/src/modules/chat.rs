use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::AppResult;

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct ChatMessage {
    pub id: Uuid,
    pub project_id: Option<Uuid>,
    pub role: String,
    pub content: String,
    pub suggested_prompt: Option<String>,
    pub created_at: DateTime<Utc>,
}

const COLUMNS: &str = "id, project_id, role, content, suggested_prompt, created_at";

pub async fn list(
    db: &PgPool,
    user_id: Uuid,
    project_id: Option<Uuid>,
) -> AppResult<Vec<ChatMessage>> {
    Ok(sqlx::query_as(&format!(
        "SELECT {COLUMNS} FROM chat_messages
         WHERE user_id = $1 AND project_id IS NOT DISTINCT FROM $2
         ORDER BY created_at ASC LIMIT 80"
    ))
    .bind(user_id)
    .bind(project_id)
    .fetch_all(db)
    .await?)
}

pub async fn insert(
    db: &PgPool,
    user_id: Uuid,
    project_id: Option<Uuid>,
    role: &str,
    content: &str,
    suggested_prompt: Option<&str>,
) -> AppResult<ChatMessage> {
    Ok(sqlx::query_as(&format!(
        "INSERT INTO chat_messages (id, user_id, project_id, role, content, suggested_prompt)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING {COLUMNS}"
    ))
    .bind(Uuid::new_v4())
    .bind(user_id)
    .bind(project_id)
    .bind(role)
    .bind(content)
    .bind(suggested_prompt)
    .fetch_one(db)
    .await?)
}

pub async fn clear(db: &PgPool, user_id: Uuid, project_id: Option<Uuid>) -> AppResult<()> {
    sqlx::query(
        "DELETE FROM chat_messages
         WHERE user_id = $1 AND project_id IS NOT DISTINCT FROM $2",
    )
    .bind(user_id)
    .bind(project_id)
    .execute(db)
    .await?;
    Ok(())
}

/// Crafts a structured French creative-direction reply + ready-to-inject prompt
/// for the AI Studio canvas, combining user intent with optional canvas context.
pub fn craft_reply(message: &str, context_prompt: Option<&str>) -> (String, String) {
    let lower = message.to_lowercase();
    let base = context_prompt
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(message.trim());

    let (angle, style_tail) = if lower.contains("ciné") || lower.contains("film") || lower.contains("vidéo") {
        (
            "Direction cinématographique : j'ai structuré le cadrage anamorphique, le mouvement de caméra et la lumière dramatique.",
            "plan cinématographique 35mm, éclairage volumétrique doux, profondeur de champ naturelle, étalonnage film subtil, mouvement lent et maîtrisé",
        )
    } else if lower.contains("produit") || lower.contains("pack") || lower.contains("studio") || lower.contains("pub") {
        (
            "Direction studio produit : composition épurée, reflets contrôlés et matières tactiles pour un rendu éditorial.",
            "photographie de studio haut de gamme, objectif 85mm, lumière latérale douce, ombres réalistes, textures minérales et mates, rendu 4K ultra-net",
        )
    } else if lower.contains("3d") || lower.contains("arch") || lower.contains("objet") || lower.contains("minimal") {
        (
            "Direction design & volumes 3D : géométrie sculpturale, matériaux nobles et ambiance lumineuse pastel.",
            "rendu 3D sculptural minimaliste, verre dépoli et céramique mate, lumière matinale rasante, ombres douces, composition équilibrée, palette éditoriale",
        )
    } else if lower.contains("idée") || lower.contains("inspire") || lower.contains("brief") {
        (
            "Voici une piste visuelle complète prête à être testée dans votre nœud TEXT :",
            "architecture futuriste baignée de lumière dorée, silhouettes minimalistes, brume légère, cadrage grand angle, esthétique éditoriale contemporaine",
        )
    } else {
        (
            "J'ai enrichi votre consigne avec le sujet principal, l'éclairage, le cadrage et le rendu des matières. Cliquez ci-dessous pour l'injecter dans AI Studio.",
            "lumière naturelle sculptée, composition équilibrée, textures détaillées, profondeur de champ cinématographique, rendu haute fidélité",
        )
    };

    let clean_base = base.trim_end_matches(['.', '!', '?']);
    let suggested = if lower.contains("idée") || lower.contains("inspire") {
        style_tail.to_owned()
    } else {
        format!("{clean_base}, {style_tail}.")
    };

    let reply = format!(
        "{angle}\n\nConseil : variez la focale (35mm pour l'espace, 85mm pour le détail) et précisez une palette dominante de 2 à 3 teintes."
    );
    (reply, suggested)
}
