use std::collections::HashSet;

use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::{AppError, AppResult};

pub const MODES: &[&str] = &["guess_prompt", "brief_vote"];
pub const STATUSES: &[&str] = &["open", "voting", "finished"];

pub struct PresetChallenge {
    pub title: &'static str,
    pub image_url: &'static str,
    pub target_prompt: &'static str,
}

/// Curated visual challenges used when launching a random Mode 1 Battle Prompt.
pub const PRESET_CHALLENGES: &[PresetChallenge] = &[
    PresetChallenge {
        title: "Volumes 3D en verre pastel",
        image_url: "/graphlab/art-3d-cubes.jpg",
        target_prompt: "cubes geometriques 3D en verre depoli pastel, lumiere studio douce, ombres delicates, rendu minimaliste et sculptural",
    },
    PresetChallenge {
        title: "Cité néon nocturne",
        image_url: "/graphlab/cyberpunk-city.jpg",
        target_prompt: "ville futuriste cyberpunk de nuit, reflets neon bleu et rose sur bitume humide, brume cinematographique, grand angle",
    },
    PresetChallenge {
        title: "Composition abstraite corail",
        image_url: "/graphlab/abstract-orange.jpg",
        target_prompt: "formes fluides abstraites orange et peche, matiere soyeuse lumineuse, degrade chaud editorial, eclairage doux",
    },
    PresetChallenge {
        title: "Moodboard bleu architectural",
        image_url: "/graphlab/moodboard-blue.jpg",
        target_prompt: "moodboard editorial bleu ciel et mer, architecture contemporaine lumineuse, textures minerales, esthetique minimaliste",
    },
];

pub const PRESET_BRIEFS: &[(&str, &str)] = &[
    (
        "Affiche Festival Lumière 2026",
        "Créez le visuel clé d’un festival d’art numérique nocturne : contraste poétique, typographie suggérée par l’espace et ambiance futuriste douce.",
    ),
    (
        "Flacon de parfum sculptural",
        "Imaginez une campagne produit minimaliste pour un parfum minéral : verre dépoli, lumière dorée matinale et socle en pierre brute.",
    ),
    (
        "Couverture d’album électro-organique",
        "Concevez une pochette carrée mêlant nature végétale et géométrie 3D lumineuse, palette pastel contemporaine.",
    ),
    (
        "Architecture d’un atelier créatif de demain",
        "Visualisez un studio de design baigné de lumière naturelle avec des matières chaudes, du bois clair et de grandes verrières.",
    ),
];

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BattleEntryView {
    pub id: Uuid,
    pub battle_id: Uuid,
    pub user_id: Uuid,
    pub user_name: String,
    pub prompt: String,
    pub media_id: Option<Uuid>,
    pub image_url: Option<String>,
    pub ai_score: Option<i32>,
    pub ai_feedback: Option<String>,
    pub vote_count: i64,
    pub submitted_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BattleView {
    pub id: Uuid,
    pub class_id: Uuid,
    pub created_by: Uuid,
    pub creator_name: String,
    pub mode: String,
    pub title: String,
    pub status: String,
    pub round_number: i32,
    /// Only exposed once the battle leaves `open` status (so Mode 1 stays fair).
    pub target_prompt: Option<String>,
    pub target_image_url: Option<String>,
    pub brief: Option<String>,
    pub challenger_a_id: Option<Uuid>,
    pub challenger_a_name: Option<String>,
    pub challenger_b_id: Option<Uuid>,
    pub challenger_b_name: Option<String>,
    pub my_vote_entry_id: Option<Uuid>,
    pub total_votes: i64,
    pub entries: Vec<BattleEntryView>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(FromRow)]
struct SessionRow {
    id: Uuid,
    class_id: Uuid,
    created_by: Uuid,
    creator_name: String,
    mode: String,
    title: String,
    status: String,
    round_number: i32,
    target_prompt: Option<String>,
    target_image_url: Option<String>,
    brief: Option<String>,
    challenger_a_id: Option<Uuid>,
    challenger_a_name: Option<String>,
    challenger_b_id: Option<Uuid>,
    challenger_b_name: Option<String>,
    created_at: DateTime<Utc>,
    updated_at: DateTime<Utc>,
}

#[derive(FromRow)]
struct EntryRow {
    id: Uuid,
    battle_id: Uuid,
    user_id: Uuid,
    user_name: String,
    prompt: String,
    media_id: Option<Uuid>,
    image_url: Option<String>,
    ai_score: Option<i32>,
    ai_feedback: Option<String>,
    vote_count: i64,
    submitted_at: DateTime<Utc>,
}

const SESSION_SELECT: &str = "SELECT b.id, b.class_id, b.created_by, uc.display_name AS creator_name,
        b.mode, b.title, b.status, b.round_number, b.target_prompt, b.target_image_url, b.brief,
        b.challenger_a_id, ua.display_name AS challenger_a_name,
        b.challenger_b_id, ub.display_name AS challenger_b_name,
        b.created_at, b.updated_at
     FROM battle_sessions b
     JOIN users uc ON uc.id = b.created_by
     LEFT JOIN users ua ON ua.id = b.challenger_a_id
     LEFT JOIN users ub ON ub.id = b.challenger_b_id";

async fn hydrate(db: &PgPool, row: SessionRow, viewer_id: Uuid) -> AppResult<BattleView> {
    let entries: Vec<EntryRow> = sqlx::query_as(
        "SELECT e.id, e.battle_id, e.user_id, u.display_name AS user_name, e.prompt,
                e.media_id, e.image_url, e.ai_score, e.ai_feedback, e.submitted_at,
                (SELECT COUNT(*) FROM battle_votes v WHERE v.entry_id = e.id) AS vote_count
         FROM battle_entries e
         JOIN users u ON u.id = e.user_id
         WHERE e.battle_id = $1
         ORDER BY vote_count DESC, e.ai_score DESC NULLS LAST, e.submitted_at ASC",
    )
    .bind(row.id)
    .fetch_all(db)
    .await?;

    let my_vote_entry_id: Option<Uuid> = sqlx::query_scalar(
        "SELECT entry_id FROM battle_votes WHERE battle_id = $1 AND voter_id = $2",
    )
    .bind(row.id)
    .bind(viewer_id)
    .fetch_optional(db)
    .await?;

    let total_votes: i64 = entries.iter().map(|e| e.vote_count).sum();
    let reveal_target = row.status != "open";

    Ok(BattleView {
        id: row.id,
        class_id: row.class_id,
        created_by: row.created_by,
        creator_name: row.creator_name,
        mode: row.mode,
        title: row.title,
        status: row.status,
        round_number: row.round_number,
        target_prompt: if reveal_target { row.target_prompt } else { None },
        target_image_url: row.target_image_url,
        brief: row.brief,
        challenger_a_id: row.challenger_a_id,
        challenger_a_name: row.challenger_a_name,
        challenger_b_id: row.challenger_b_id,
        challenger_b_name: row.challenger_b_name,
        my_vote_entry_id,
        total_votes,
        entries: entries
            .into_iter()
            .map(|e| BattleEntryView {
                id: e.id,
                battle_id: e.battle_id,
                user_id: e.user_id,
                user_name: e.user_name,
                prompt: e.prompt,
                media_id: e.media_id,
                image_url: e.image_url,
                ai_score: e.ai_score,
                ai_feedback: e.ai_feedback,
                vote_count: e.vote_count,
                submitted_at: e.submitted_at,
            })
            .collect(),
        created_at: row.created_at,
        updated_at: row.updated_at,
    })
}

pub async fn list_for_class(
    db: &PgPool,
    class_id: Uuid,
    viewer_id: Uuid,
) -> AppResult<Vec<BattleView>> {
    let rows: Vec<SessionRow> = sqlx::query_as(&format!(
        "{SESSION_SELECT} WHERE b.class_id = $1 ORDER BY b.created_at DESC LIMIT 30"
    ))
    .bind(class_id)
    .fetch_all(db)
    .await?;

    let mut out = Vec::with_capacity(rows.len());
    for row in rows {
        out.push(hydrate(db, row, viewer_id).await?);
    }
    Ok(out)
}

pub async fn find_view(db: &PgPool, battle_id: Uuid, viewer_id: Uuid) -> AppResult<BattleView> {
    let row: SessionRow = sqlx::query_as(&format!("{SESSION_SELECT} WHERE b.id = $1"))
        .bind(battle_id)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::NotFound)?;
    hydrate(db, row, viewer_id).await
}

pub async fn class_id_of(db: &PgPool, battle_id: Uuid) -> AppResult<Uuid> {
    sqlx::query_scalar("SELECT class_id FROM battle_sessions WHERE id = $1")
        .bind(battle_id)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::NotFound)
}

pub struct NewBattle<'a> {
    pub class_id: Uuid,
    pub created_by: Uuid,
    pub mode: &'a str,
    pub title: &'a str,
    pub target_prompt: Option<&'a str>,
    pub target_image_url: Option<&'a str>,
    pub brief: Option<&'a str>,
    pub challenger_a_id: Option<Uuid>,
    pub challenger_b_id: Option<Uuid>,
}

pub async fn create(db: &PgPool, b: NewBattle<'_>) -> AppResult<BattleView> {
    let id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO battle_sessions
            (id, class_id, created_by, mode, title, target_prompt, target_image_url, brief, challenger_a_id, challenger_b_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
    )
    .bind(id)
    .bind(b.class_id)
    .bind(b.created_by)
    .bind(b.mode)
    .bind(b.title)
    .bind(b.target_prompt)
    .bind(b.target_image_url)
    .bind(b.brief)
    .bind(b.challenger_a_id)
    .bind(b.challenger_b_id)
    .execute(db)
    .await?;

    find_view(db, id, b.created_by).await
}

pub async fn upsert_entry(
    db: &PgPool,
    battle_id: Uuid,
    user_id: Uuid,
    prompt: &str,
    media_id: Option<Uuid>,
    image_url: Option<&str>,
) -> AppResult<BattleView> {
    #[derive(FromRow)]
    struct BattleMeta {
        mode: String,
        status: String,
        target_prompt: Option<String>,
        challenger_a_id: Option<Uuid>,
        challenger_b_id: Option<Uuid>,
    }

    let meta: BattleMeta = sqlx::query_as(
        "SELECT mode, status, target_prompt, challenger_a_id, challenger_b_id
         FROM battle_sessions WHERE id = $1",
    )
    .bind(battle_id)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)?;

    if meta.status != "open" {
        return Err(AppError::Validation(
            "les participations sont closes pour cette manche".into(),
        ));
    }

    // In Mode 1, if two duelists were explicitly designated, enforce them.
    if meta.mode == "guess_prompt"
        && (meta.challenger_a_id.is_some() || meta.challenger_b_id.is_some())
        && meta.challenger_a_id != Some(user_id)
        && meta.challenger_b_id != Some(user_id)
    {
        return Err(AppError::Forbidden(
            "seuls les deux participants du duel peuvent soumettre un prompt".into(),
        ));
    }

    let (ai_score, ai_feedback) = if meta.mode == "guess_prompt" {
        let target = meta.target_prompt.as_deref().unwrap_or("");
        let (score, feedback) = score_prompt_proximity(target, prompt);
        (Some(score), Some(feedback))
    } else {
        (None, None)
    };

    sqlx::query(
        "INSERT INTO battle_entries (id, battle_id, user_id, prompt, media_id, image_url, ai_score, ai_feedback)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (battle_id, user_id) DO UPDATE SET
            prompt = EXCLUDED.prompt,
            media_id = EXCLUDED.media_id,
            image_url = EXCLUDED.image_url,
            ai_score = EXCLUDED.ai_score,
            ai_feedback = EXCLUDED.ai_feedback,
            submitted_at = now()",
    )
    .bind(Uuid::new_v4())
    .bind(battle_id)
    .bind(user_id)
    .bind(prompt)
    .bind(media_id)
    .bind(image_url)
    .bind(ai_score)
    .bind(ai_feedback)
    .execute(db)
    .await?;

    // In Mode 1 (duel), once 2 entries are submitted, automatically open class voting.
    if meta.mode == "guess_prompt" {
        let count: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM battle_entries WHERE battle_id = $1")
                .bind(battle_id)
                .fetch_one(db)
                .await?;
        if count >= 2 {
            sqlx::query(
                "UPDATE battle_sessions SET status = 'voting', updated_at = now() WHERE id = $1",
            )
            .bind(battle_id)
            .execute(db)
            .await?;
        }
    }

    find_view(db, battle_id, user_id).await
}

pub async fn set_status(
    db: &PgPool,
    battle_id: Uuid,
    viewer_id: Uuid,
    status: &str,
) -> AppResult<BattleView> {
    let result = sqlx::query(
        "UPDATE battle_sessions SET status = $2, updated_at = now() WHERE id = $1",
    )
    .bind(battle_id)
    .bind(status)
    .execute(db)
    .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    find_view(db, battle_id, viewer_id).await
}

pub async fn cast_vote(
    db: &PgPool,
    battle_id: Uuid,
    voter_id: Uuid,
    entry_id: Uuid,
) -> AppResult<BattleView> {
    let status: String = sqlx::query_scalar("SELECT status FROM battle_sessions WHERE id = $1")
        .bind(battle_id)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::NotFound)?;

    if status == "finished" {
        return Err(AppError::Validation("cette manche est déjà terminée".into()));
    }

    let entry_owner: Uuid = sqlx::query_scalar(
        "SELECT user_id FROM battle_entries WHERE id = $1 AND battle_id = $2",
    )
    .bind(entry_id)
    .bind(battle_id)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)?;

    if entry_owner == voter_id {
        return Err(AppError::Validation(
            "vous ne pouvez pas voter pour votre propre participation".into(),
        ));
    }

    sqlx::query(
        "INSERT INTO battle_votes (battle_id, voter_id, entry_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (battle_id, voter_id) DO UPDATE SET
            entry_id = EXCLUDED.entry_id,
            created_at = now()",
    )
    .bind(battle_id)
    .bind(voter_id)
    .bind(entry_id)
    .execute(db)
    .await?;

    find_view(db, battle_id, voter_id).await
}

fn normalize_tokens(input: &str) -> HashSet<String> {
    let stop: HashSet<&str> = [
        "le", "la", "les", "un", "une", "des", "de", "du", "et", "en", "sur", "avec", "pour",
        "dans", "aux", "par", "the", "and", "with", "for",
    ]
    .into_iter()
    .collect();

    input
        .to_lowercase()
        .replace(['é', 'è', 'ê', 'ë'], "e")
        .replace(['à', 'â', 'ä'], "a")
        .replace(['î', 'ï'], "i")
        .replace(['ô', 'ö'], "o")
        .replace(['ù', 'û', 'ü'], "u")
        .replace('ç', "c")
        .split(|c: char| !c.is_alphanumeric())
        .filter(|w| w.len() >= 3 && !stop.contains(w))
        .map(str::to_owned)
        .collect()
}

/// Computes an indicative AI proximity score (0..100) + concise French feedback
/// between the secret reference prompt and a student's guessed prompt.
pub fn score_prompt_proximity(target: &str, guess: &str) -> (i32, String) {
    let target_tokens = normalize_tokens(target);
    let guess_tokens = normalize_tokens(guess);

    if target_tokens.is_empty() || guess_tokens.is_empty() {
        return (
            15,
            "Prompt trop court : ajoutez le sujet, la lumière et le style visuel.".into(),
        );
    }

    let mut matched = 0usize;
    for t in &target_tokens {
        let hit = guess_tokens.iter().any(|g| {
            g == t
                || (g.len() >= 4 && t.len() >= 4 && (g.starts_with(&t[..4]) || t.starts_with(&g[..4])))
        });
        if hit {
            matched += 1;
        }
    }

    let recall = matched as f64 / target_tokens.len() as f64;
    let precision = matched as f64 / guess_tokens.len().max(1) as f64;
    let f1 = if recall + precision > 0.0 {
        2.0 * recall * precision / (recall + precision)
    } else {
        0.0
    };
    let richness_bonus = (guess_tokens.len().min(12) as f64 / 12.0) * 18.0;
    let raw = (18.0 + f1 * 68.0 + richness_bonus).round().clamp(12.0, 99.0) as i32;

    let feedback = if raw >= 78 {
        "Excellente lecture visuelle : sujet, ambiance lumineuse et style très fidèles.".into()
    } else if raw >= 55 {
        "Bonne direction : plusieurs éléments clés sont captés, affinez matières et éclairage.".into()
    } else {
        "Piste intéressante : précisez davantage le sujet principal, les couleurs et le cadrage.".into()
    };

    (raw, feedback)
}

#[cfg(test)]
mod tests {
    use super::score_prompt_proximity;

    #[test]
    fn closer_prompt_scores_higher() {
        let target = "cubes geometriques 3D en verre depoli pastel, lumiere studio douce";
        let (close, _) = score_prompt_proximity(target, "cubes 3D verre pastel lumiere douce studio");
        let (far, _) = score_prompt_proximity(target, "foret sombre pluvieuse");
        assert!(close > far);
        assert!(close >= 70);
    }
}
