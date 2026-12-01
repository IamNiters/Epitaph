//! Provider keys and budgets: `/api/v1/billing/*`. Keys are write-only for
//! clients: they are validated against the provider, encrypted, and only a
//! hint is ever returned.

use axum::{extract::State, http::StatusCode};
use serde::{Deserialize, Deserializer};
use uuid::Uuid;

use crate::{
    adapters::ai::ProviderError,
    auth::AuthUser,
    error::{AppError, AppResult},
    extract::{Json, Path},
    modules::{
        billing::{self, KeyView, MemberUsage, Scope, ScopeKind, Source},
        education,
    },
    secrets,
    state::AppState,
};

fn nullable<'de, D, T>(d: D) -> Result<Option<Option<T>>, D::Error>
where
    D: Deserializer<'de>,
    T: Deserialize<'de>,
{
    Option::<T>::deserialize(d).map(Some)
}

/// `GET /billing/sources` — keys the caller can pay with, and what is left.
pub async fn sources(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<Vec<Source>>> {
    Ok(Json(billing::sources(&state.db, auth.id).await?))
}

fn parse_scope(kind: &str, id: Uuid) -> AppResult<Scope> {
    let kind = match kind {
        "organization" | "organizations" => ScopeKind::Organization,
        "class" | "classes" => ScopeKind::Class,
        _ => return Err(AppError::NotFound),
    };
    Ok(Scope { kind, id })
}

/// Who may manage a key: its owner, organization owners/admins, class teachers.
async fn require_manager(state: &AppState, scope: Scope, user: Uuid) -> AppResult<()> {
    match scope.kind {
        ScopeKind::User if scope.id == user => Ok(()),
        ScopeKind::User => Err(AppError::NotFound),
        ScopeKind::Organization => {
            education::require_org_role(&state.db, scope.id, user, &["owner", "admin"])
                .await
                .map(|_| ())
        }
        ScopeKind::Class => education::require_class_teacher(&state.db, scope.id, user).await,
    }
}

fn me(auth: &AuthUser) -> Scope {
    Scope {
        kind: ScopeKind::User,
        id: auth.id,
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PutKeyBody {
    api_key: Option<String>,
    #[serde(default, deserialize_with = "nullable")]
    monthly_limit: Option<Option<f64>>,
    #[serde(default, deserialize_with = "nullable")]
    member_monthly_limit: Option<Option<f64>>,
}

fn check_limit(field: &str, v: Option<Option<f64>>) -> AppResult<Option<Option<f64>>> {
    if let Some(Some(n)) = v {
        if !n.is_finite() || !(0.0..=10_000_000.0).contains(&n) {
            return Err(AppError::Validation(format!(
                "{field} must be between 0 and 10000000 credits"
            )));
        }
    }
    Ok(v)
}

async fn get_key(state: &AppState, scope: Scope) -> AppResult<Json<Option<KeyView>>> {
    Ok(Json(match billing::find_key(&state.db, scope).await? {
        Some(key) => Some(billing::view(&state.db, scope, key).await?),
        None => None,
    }))
}

async fn put_key(
    state: &AppState,
    scope: Scope,
    user: Uuid,
    body: PutKeyBody,
) -> AppResult<Json<Option<KeyView>>> {
    let monthly = check_limit("monthlyLimit", body.monthly_limit)?;
    let member = check_limit("memberMonthlyLimit", body.member_monthly_limit)?;
    if scope.kind == ScopeKind::User && member.is_some() {
        return Err(AppError::Validation(
            "memberMonthlyLimit only applies to organization and class keys".into(),
        ));
    }

    if let Some(raw) = body.api_key.as_deref() {
        let key = raw.trim();
        if key.is_empty() || key.len() > 200 || key.chars().any(char::is_whitespace) {
            return Err(AppError::Validation("apiKey is not a valid API key".into()));
        }
        let secrets = state.secrets.as_ref().ok_or_else(|| {
            AppError::ServiceUnavailable(
                "les clés API ne peuvent pas être enregistrées : SECRETS_KEY n'est pas configuré sur le serveur".into(),
            )
        })?;
        // Validates the key before storing it.
        match state.ai.balance(key).await {
            Ok(_) => {}
            Err(ProviderError::InvalidKey) => {
                return Err(AppError::Validation(
                    "KIE refuse cette clé API : vérifiez-la sur kie.ai/api-key".into(),
                ))
            }
            Err(e) => return Err(e.into()),
        }
        let sealed = secrets.seal(key)?;
        billing::save_key(
            &state.db,
            scope,
            &sealed.ciphertext,
            &sealed.nonce,
            &secrets::hint(key),
            user,
        )
        .await?;
    } else if billing::find_key(&state.db, scope).await?.is_none() {
        return Err(AppError::Validation(
            "apiKey is required to create a key".into(),
        ));
    }

    if monthly.is_some() || member.is_some() {
        billing::update_limits(&state.db, scope, monthly, member).await?;
    }
    get_key(state, scope).await
}

async fn delete_key(state: &AppState, scope: Scope) -> AppResult<StatusCode> {
    if billing::delete_key(&state.db, scope).await? {
        Ok(StatusCode::NO_CONTENT)
    } else {
        Err(AppError::NotFound)
    }
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Balance {
    credits: f64,
}

async fn balance(state: &AppState, scope: Scope) -> AppResult<Json<Balance>> {
    let key = billing::find_key(&state.db, scope)
        .await?
        .ok_or(AppError::NotFound)?;
    let secrets = state.secrets.as_ref().ok_or_else(|| {
        AppError::ServiceUnavailable("SECRETS_KEY n'est pas configuré sur le serveur".into())
    })?;
    let plain = secrets.open(&key.ciphertext, &key.nonce)?;
    Ok(Json(Balance {
        credits: state.ai.balance(&plain).await?,
    }))
}

// --- My key -----------------------------------------------------------------

pub async fn get_mine(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<Option<KeyView>>> {
    get_key(&state, me(&auth)).await
}

pub async fn put_mine(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(body): Json<PutKeyBody>,
) -> AppResult<Json<Option<KeyView>>> {
    put_key(&state, me(&auth), auth.id, body).await
}

pub async fn delete_mine(State(state): State<AppState>, auth: AuthUser) -> AppResult<StatusCode> {
    delete_key(&state, me(&auth)).await
}

pub async fn balance_mine(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<Balance>> {
    balance(&state, me(&auth)).await
}

// --- Organization and class keys -------------------------------------------

pub async fn get_scoped(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((kind, id)): Path<(String, Uuid)>,
) -> AppResult<Json<Option<KeyView>>> {
    let scope = parse_scope(&kind, id)?;
    require_manager(&state, scope, auth.id).await?;
    get_key(&state, scope).await
}

pub async fn put_scoped(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((kind, id)): Path<(String, Uuid)>,
    Json(body): Json<PutKeyBody>,
) -> AppResult<Json<Option<KeyView>>> {
    let scope = parse_scope(&kind, id)?;
    require_manager(&state, scope, auth.id).await?;
    put_key(&state, scope, auth.id, body).await
}

pub async fn delete_scoped(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((kind, id)): Path<(String, Uuid)>,
) -> AppResult<StatusCode> {
    let scope = parse_scope(&kind, id)?;
    require_manager(&state, scope, auth.id).await?;
    delete_key(&state, scope).await
}

pub async fn balance_scoped(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((kind, id)): Path<(String, Uuid)>,
) -> AppResult<Json<Balance>> {
    let scope = parse_scope(&kind, id)?;
    require_manager(&state, scope, auth.id).await?;
    balance(&state, scope).await
}

/// `GET /billing/keys/{scope}/{id}/members` — spending per member this month.
pub async fn members(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((kind, id)): Path<(String, Uuid)>,
) -> AppResult<Json<Vec<MemberUsage>>> {
    let scope = parse_scope(&kind, id)?;
    require_manager(&state, scope, auth.id).await?;
    let key = billing::find_key(&state.db, scope)
        .await?
        .ok_or(AppError::NotFound)?;
    Ok(Json(billing::member_usage(&state.db, scope, key.id).await?))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MemberLimitBody {
    /// `null` returns the member to the key's default limit.
    monthly_limit: Option<f64>,
}

/// `PUT /billing/keys/{scope}/{id}/members/{userId}`
pub async fn set_member_limit(
    State(state): State<AppState>,
    auth: AuthUser,
    Path((kind, id, user_id)): Path<(String, Uuid, Uuid)>,
    Json(body): Json<MemberLimitBody>,
) -> AppResult<Json<Vec<MemberUsage>>> {
    let scope = parse_scope(&kind, id)?;
    require_manager(&state, scope, auth.id).await?;
    check_limit("monthlyLimit", Some(body.monthly_limit))?;
    let key = billing::find_key(&state.db, scope)
        .await?
        .ok_or(AppError::NotFound)?;
    let usage = billing::member_usage(&state.db, scope, key.id).await?;
    if !usage.iter().any(|m| m.user_id == user_id) {
        return Err(AppError::NotFound);
    }
    billing::set_member_limit(&state.db, key.id, user_id, body.monthly_limit).await?;
    Ok(Json(billing::member_usage(&state.db, scope, key.id).await?))
}
