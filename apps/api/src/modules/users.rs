use chrono::{DateTime, Utc};
use serde::Serialize;
use serde_json::{Map, Value};
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::{conflict_on_unique, AppError, AppResult};

pub const ROLES: &[&str] = &["student", "teacher", "creator"];

pub const VALID_SKINS: &[&str] = &[
    "default",
    "terminal",
    "cyberpunk",
    "liquid-glass",
    "skeuomorphic",
    "long-shadow",
    "neumorphism",
    "editorial",
    "blueprint",
    "neo-brutalist",
    "focus",
    "retro-os",
];

pub const VALID_MODES: &[&str] = &["light", "dark"];

pub const VALID_APPS: &[&str] = &[
    "hub",
    "graphlabs",
    "layer",
    "aula",
    "forma",
    "motion",
    "campaign",
    "orbit",
    "collective",
];

pub const VALID_COLORS: &[&str] = &[
    "canvas",
    "surface",
    "surface-secondary",
    "text",
    "muted",
    "border",
    "lavender",
    "blue",
    "peach",
    "sage",
    "butter",
];

pub const VALID_FONTS: &[&str] = &[
    "Inter",
    "Space Grotesk",
    "Manrope",
    "JetBrains Mono",
    "IBM Plex Mono",
    "Instrument Serif",
    "Système",
];

const MAX_UI_PREFERENCES_BYTES: usize = 16 * 1024;

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct User {
    pub id: Uuid,
    pub email: String,
    pub display_name: String,
    pub role: String,
    pub gallery_public: bool,
    pub default_image_model: String,
    pub default_video_model: String,
    pub default_upscale_model: String,
    pub ui_preferences: Value,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(FromRow)]
pub struct Credentials {
    pub id: Uuid,
    pub password_hash: String,
}

const COLUMNS: &str = "id, email, display_name, role, gallery_public, default_image_model, default_video_model, default_upscale_model, ui_preferences, created_at, updated_at";

pub async fn create<'e>(
    db: impl sqlx::PgExecutor<'e>,
    email: &str,
    password_hash: &str,
    display_name: &str,
    role: &str,
) -> AppResult<User> {
    sqlx::query_as(&format!(
        "INSERT INTO users (id, email, password_hash, display_name, role)
         VALUES ($1, $2, $3, $4, $5) RETURNING {COLUMNS}"
    ))
    .bind(Uuid::new_v4())
    .bind(email)
    .bind(password_hash)
    .bind(display_name)
    .bind(role)
    .fetch_one(db)
    .await
    .map_err(|e| conflict_on_unique(e, "an account with this email already exists"))
}

pub async fn credentials_by_email(db: &PgPool, email: &str) -> AppResult<Option<Credentials>> {
    Ok(
        sqlx::query_as("SELECT id, password_hash FROM users WHERE email = $1")
            .bind(email)
            .fetch_optional(db)
            .await?,
    )
}

pub async fn find(db: &PgPool, id: Uuid) -> AppResult<User> {
    sqlx::query_as(&format!("SELECT {COLUMNS} FROM users WHERE id = $1"))
        .bind(id)
        .fetch_optional(db)
        .await?
        // A valid token for a deleted account is treated as unauthenticated.
        .ok_or(AppError::Unauthorized)
}

pub struct ProfilePatch<'a> {
    pub display_name: Option<&'a str>,
    pub role: Option<&'a str>,
    pub gallery_public: Option<bool>,
    pub default_image_model: Option<&'a str>,
    pub default_video_model: Option<&'a str>,
    pub default_upscale_model: Option<&'a str>,
    pub ui_preferences: Option<&'a Value>,
}

pub async fn update_profile(db: &PgPool, id: Uuid, patch: ProfilePatch<'_>) -> AppResult<User> {
    sqlx::query_as(&format!(
        "UPDATE users SET
            display_name = COALESCE($2, display_name),
            role = COALESCE($3, role),
            gallery_public = COALESCE($4, gallery_public),
            default_image_model = COALESCE($5, default_image_model),
            default_video_model = COALESCE($6, default_video_model),
            default_upscale_model = COALESCE($7, default_upscale_model),
            ui_preferences = COALESCE($8, ui_preferences),
            updated_at = now()
         WHERE id = $1 RETURNING {COLUMNS}"
    ))
    .bind(id)
    .bind(patch.display_name)
    .bind(patch.role)
    .bind(patch.gallery_public)
    .bind(patch.default_image_model)
    .bind(patch.default_video_model)
    .bind(patch.default_upscale_model)
    .bind(patch.ui_preferences)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::Unauthorized)
}

/// Renames a user (used by teachers and organization managers for students).
pub async fn set_display_name(db: &PgPool, id: Uuid, display_name: &str) -> AppResult<()> {
    let updated =
        sqlx::query("UPDATE users SET display_name = $2, updated_at = now() WHERE id = $1")
            .bind(id)
            .bind(display_name)
            .execute(db)
            .await?;
    if updated.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    Ok(())
}

pub async fn id_by_email(db: &PgPool, email: &str) -> AppResult<Option<Uuid>> {
    Ok(sqlx::query_scalar("SELECT id FROM users WHERE email = $1")
        .bind(email)
        .fetch_optional(db)
        .await?)
}

pub async fn password_hash(db: &PgPool, id: Uuid) -> AppResult<String> {
    sqlx::query_scalar("SELECT password_hash FROM users WHERE id = $1")
        .bind(id)
        .fetch_optional(db)
        .await?
        .ok_or(AppError::Unauthorized)
}

pub async fn set_password<'e>(
    db: impl sqlx::PgExecutor<'e>,
    id: Uuid,
    password_hash: &str,
) -> AppResult<()> {
    sqlx::query("UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1")
        .bind(id)
        .bind(password_hash)
        .execute(db)
        .await?;
    Ok(())
}

fn is_hex_color(value: &str) -> bool {
    let bytes = value.as_bytes();
    bytes.len() == 7 && bytes[0] == b'#' && bytes[1..].iter().all(|b| b.is_ascii_hexdigit())
}

fn validate_palette_map(path: &str, value: &Value) -> AppResult<Value> {
    let obj = value
        .as_object()
        .ok_or_else(|| AppError::Validation(format!("{path} must be an object")))?;
    let mut clean = Map::new();
    for (k, v) in obj {
        if !VALID_COLORS.contains(&k.as_str()) {
            return Err(AppError::Validation(format!(
                "{path}.{k} is not a valid color token"
            )));
        }
        let hex = v
            .as_str()
            .ok_or_else(|| AppError::Validation(format!("{path}.{k} must be a hex color")))?;
        if !is_hex_color(hex) {
            return Err(AppError::Validation(format!(
                "{path}.{k} must be a 6-digit hex color (#RRGGBB)"
            )));
        }
        clean.insert(k.clone(), Value::String(hex.to_ascii_uppercase()));
    }
    Ok(Value::Object(clean))
}

fn validate_int_range(path: &str, value: &Value, min: i64, max: i64) -> AppResult<Value> {
    let n = value
        .as_i64()
        .ok_or_else(|| AppError::Validation(format!("{path} must be an integer")))?;
    if n < min || n > max {
        return Err(AppError::Validation(format!(
            "{path} must be between {min} and {max}"
        )));
    }
    Ok(Value::from(n))
}

fn validate_overrides(path: &str, value: &Value) -> AppResult<Value> {
    let obj = value
        .as_object()
        .ok_or_else(|| AppError::Validation(format!("{path} must be an object")))?;
    let mut clean = Map::new();
    for (k, v) in obj {
        if v.is_null() {
            continue;
        }
        match k.as_str() {
            "light" | "dark" => {
                clean.insert(k.clone(), validate_palette_map(&format!("{path}.{k}"), v)?);
            }
            "radius" => {
                clean.insert(
                    k.clone(),
                    validate_int_range(&format!("{path}.radius"), v, 0, 32)?,
                );
            }
            "gap" => {
                clean.insert(
                    k.clone(),
                    validate_int_range(&format!("{path}.gap"), v, 4, 32)?,
                );
            }
            "scale" => {
                clean.insert(
                    k.clone(),
                    validate_int_range(&format!("{path}.scale"), v, 85, 120)?,
                );
            }
            "duration" => {
                clean.insert(
                    k.clone(),
                    validate_int_range(&format!("{path}.duration"), v, 0, 600)?,
                );
            }
            "ui" | "heading" => {
                let font = v
                    .as_str()
                    .ok_or_else(|| AppError::Validation(format!("{path}.{k} must be a string")))?;
                if !VALID_FONTS.contains(&font) {
                    return Err(AppError::Validation(format!(
                        "{path}.{k} must be an allowed font"
                    )));
                }
                clean.insert(k.clone(), Value::String(font.to_owned()));
            }
            _ => {
                return Err(AppError::Validation(format!(
                    "{path}.{k} is not a supported override"
                )));
            }
        }
    }
    Ok(Value::Object(clean))
}

fn validate_target_config(path: &str, value: &Value) -> AppResult<Value> {
    let obj = value
        .as_object()
        .ok_or_else(|| AppError::Validation(format!("{path} must be an object")))?;
    let mut clean = Map::new();
    for (k, v) in obj {
        if v.is_null() {
            continue;
        }
        match k.as_str() {
            "mode" => {
                let mode = v
                    .as_str()
                    .ok_or_else(|| AppError::Validation(format!("{path}.mode must be a string")))?;
                if !VALID_MODES.contains(&mode) {
                    return Err(AppError::Validation(format!(
                        "{path}.mode must be one of: {}",
                        VALID_MODES.join(", ")
                    )));
                }
                clean.insert(k.clone(), Value::String(mode.to_owned()));
            }
            "skin" => {
                let skin = v
                    .as_str()
                    .ok_or_else(|| AppError::Validation(format!("{path}.skin must be a string")))?;
                if !VALID_SKINS.contains(&skin) {
                    return Err(AppError::Validation(format!(
                        "{path}.skin must be a known skin id"
                    )));
                }
                clean.insert(k.clone(), Value::String(skin.to_owned()));
            }
            "overrides" => {
                let ov = validate_overrides(&format!("{path}.overrides"), v)?;
                if ov.as_object().is_some_and(|m| !m.is_empty()) {
                    clean.insert(k.clone(), ov);
                }
            }
            _ => {
                return Err(AppError::Validation(format!(
                    "{path}.{k} is not a supported field"
                )));
            }
        }
    }
    Ok(Value::Object(clean))
}

/// Validates and normalizes `uiPreferences` before storing in PostgreSQL JSONB.
/// Never accepts arbitrary CSS strings — only typed tokens within strict bounds.
pub fn validate_ui_preferences(value: &Value) -> AppResult<Value> {
    let encoded_len = serde_json::to_vec(value)
        .map_err(|_| AppError::Validation("uiPreferences is not valid JSON".into()))?
        .len();
    if encoded_len > MAX_UI_PREFERENCES_BYTES {
        return Err(AppError::Validation(
            "uiPreferences exceeds maximum allowed size".into(),
        ));
    }
    let obj = value
        .as_object()
        .ok_or_else(|| AppError::Validation("uiPreferences must be an object".into()))?;
    let mut clean = Map::new();
    clean.insert("version".into(), Value::from(1));

    for (k, v) in obj {
        if v.is_null() {
            continue;
        }
        match k.as_str() {
            "version" => {
                if v.as_i64() != Some(1) {
                    return Err(AppError::Validation(
                        "uiPreferences.version must be 1".into(),
                    ));
                }
            }
            "global" => {
                clean.insert(
                    "global".into(),
                    validate_target_config("uiPreferences.global", v)?,
                );
            }
            "apps" => {
                let apps_obj = v.as_object().ok_or_else(|| {
                    AppError::Validation("uiPreferences.apps must be an object".into())
                })?;
                let mut clean_apps = Map::new();
                for (app_id, app_val) in apps_obj {
                    if app_val.is_null() {
                        continue;
                    }
                    if !VALID_APPS.contains(&app_id.as_str()) {
                        return Err(AppError::Validation(format!(
                            "uiPreferences.apps.{app_id} is not a known app"
                        )));
                    }
                    let validated =
                        validate_target_config(&format!("uiPreferences.apps.{app_id}"), app_val)?;
                    if validated.as_object().is_some_and(|m| !m.is_empty()) {
                        clean_apps.insert(app_id.clone(), validated);
                    }
                }
                clean.insert("apps".into(), Value::Object(clean_apps));
            }
            _ => {
                return Err(AppError::Validation(format!(
                    "uiPreferences.{k} is not a supported field"
                )));
            }
        }
    }

    Ok(Value::Object(clean))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn accepts_valid_ui_preferences() {
        let input = json!({
            "version": 1,
            "global": {
                "mode": "dark",
                "skin": "terminal",
                "overrides": {
                    "radius": 2,
                    "gap": 16,
                    "scale": 100,
                    "duration": 0,
                    "ui": "JetBrains Mono",
                    "heading": "IBM Plex Mono",
                    "dark": { "lavender": "#c4a7ff" }
                }
            },
            "apps": {
                "aula": { "mode": "light", "skin": "editorial" },
                "layer": { "skin": "liquid-glass" }
            }
        });
        let clean = validate_ui_preferences(&input).expect("should validate");
        assert_eq!(clean["global"]["overrides"]["dark"]["lavender"], "#C4A7FF");
        assert_eq!(clean["apps"]["aula"]["skin"], "editorial");
    }

    #[test]
    fn rejects_unknown_skin_and_bad_hex() {
        let bad_skin = json!({ "global": { "skin": "evil; background: url(x)" } });
        assert!(validate_ui_preferences(&bad_skin).is_err());

        let bad_hex = json!({ "global": { "overrides": { "light": { "canvas": "red" } } } });
        assert!(validate_ui_preferences(&bad_hex).is_err());

        let bad_radius = json!({ "global": { "overrides": { "radius": 999 } } });
        assert!(validate_ui_preferences(&bad_radius).is_err());
    }
}
