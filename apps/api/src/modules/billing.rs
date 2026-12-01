//! Provider keys (bring your own key) and monthly credit budgets.
//!
//! A KIE key belongs to a user, an organization or a class. When generating,
//! the user picks a payment source among the keys they may use (their own,
//! their classes', their organizations'). Budgets are in KIE credits per
//! calendar month (UTC): a cap for the whole key and, for organization and
//! class keys, a cap per member (default + per-member overrides).
//!
//! Spending = credits of this month's jobs that did not fail: the actual
//! charge reported by the provider, or the estimate while the job runs.

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, PgExecutor, PgPool, Postgres, Transaction};
use uuid::Uuid;

use crate::error::{AppError, AppResult};

pub const PROVIDER: &str = "kie";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ScopeKind {
    User,
    Organization,
    Class,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Scope {
    pub kind: ScopeKind,
    pub id: Uuid,
}

impl Scope {
    pub fn kind_str(&self) -> &'static str {
        match self.kind {
            ScopeKind::User => "user",
            ScopeKind::Organization => "organization",
            ScopeKind::Class => "class",
        }
    }

    fn column(&self) -> &'static str {
        match self.kind {
            ScopeKind::User => "user_id",
            ScopeKind::Organization => "organization_id",
            ScopeKind::Class => "class_id",
        }
    }
}

/// A stored key with its limits (the secret stays sealed).
#[derive(Debug, FromRow)]
pub struct StoredKey {
    pub id: Uuid,
    pub ciphertext: Vec<u8>,
    pub nonce: Vec<u8>,
    pub hint: String,
    pub monthly_limit: Option<f64>,
    pub member_monthly_limit: Option<f64>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

const KEY_COLUMNS: &str =
    "id, ciphertext, nonce, hint, monthly_limit, member_monthly_limit, created_at, updated_at";

/// What clients see about a key.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KeyView {
    pub scope: &'static str,
    pub scope_id: Uuid,
    pub provider: &'static str,
    pub hint: String,
    pub monthly_limit: Option<f64>,
    pub member_monthly_limit: Option<f64>,
    pub spent_this_month: f64,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

pub async fn find_key(db: impl PgExecutor<'_>, scope: Scope) -> AppResult<Option<StoredKey>> {
    Ok(sqlx::query_as(&format!(
        "SELECT {KEY_COLUMNS} FROM provider_keys WHERE {} = $1 AND provider = $2",
        scope.column()
    ))
    .bind(scope.id)
    .bind(PROVIDER)
    .fetch_optional(db)
    .await?)
}

pub async fn key_secret(db: &PgPool, key_id: Uuid) -> AppResult<Option<(Vec<u8>, Vec<u8>)>> {
    Ok(
        sqlx::query_as("SELECT ciphertext, nonce FROM provider_keys WHERE id = $1")
            .bind(key_id)
            .fetch_optional(db)
            .await?,
    )
}

pub async fn view(db: &PgPool, scope: Scope, key: StoredKey) -> AppResult<KeyView> {
    Ok(KeyView {
        scope: scope.kind_str(),
        scope_id: scope.id,
        provider: PROVIDER,
        hint: key.hint,
        monthly_limit: key.monthly_limit,
        member_monthly_limit: key.member_monthly_limit,
        spent_this_month: spent(db, scope, None).await?,
        created_at: key.created_at,
        updated_at: key.updated_at,
    })
}

/// Stores (or replaces) the secret of a scope's key; limits are kept.
pub async fn save_key(
    db: &PgPool,
    scope: Scope,
    ciphertext: &[u8],
    nonce: &[u8],
    hint: &str,
    by: Uuid,
) -> AppResult<()> {
    let col = scope.column();
    sqlx::query(&format!(
        "INSERT INTO provider_keys (id, {col}, provider, ciphertext, nonce, hint, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT ({col}, provider) WHERE {col} IS NOT NULL DO UPDATE SET
            ciphertext = EXCLUDED.ciphertext, nonce = EXCLUDED.nonce, hint = EXCLUDED.hint,
            created_by = EXCLUDED.created_by, updated_at = now()"
    ))
    .bind(Uuid::new_v4())
    .bind(scope.id)
    .bind(PROVIDER)
    .bind(ciphertext)
    .bind(nonce)
    .bind(hint)
    .bind(by)
    .execute(db)
    .await?;
    Ok(())
}

/// `Some(None)` removes a limit, `None` leaves it unchanged.
pub async fn update_limits(
    db: &PgPool,
    scope: Scope,
    monthly: Option<Option<f64>>,
    member: Option<Option<f64>>,
) -> AppResult<()> {
    let res = sqlx::query(&format!(
        "UPDATE provider_keys SET
            monthly_limit = CASE WHEN $3 THEN $4 ELSE monthly_limit END,
            member_monthly_limit = CASE WHEN $5 THEN $6 ELSE member_monthly_limit END,
            updated_at = now()
         WHERE {} = $1 AND provider = $2",
        scope.column()
    ))
    .bind(scope.id)
    .bind(PROVIDER)
    .bind(monthly.is_some())
    .bind(monthly.flatten())
    .bind(member.is_some())
    .bind(member.flatten())
    .execute(db)
    .await?;
    if res.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    Ok(())
}

pub async fn delete_key(db: &PgPool, scope: Scope) -> AppResult<bool> {
    let res = sqlx::query(&format!(
        "DELETE FROM provider_keys WHERE {} = $1 AND provider = $2",
        scope.column()
    ))
    .bind(scope.id)
    .bind(PROVIDER)
    .execute(db)
    .await?;
    Ok(res.rows_affected() > 0)
}

/// Credits spent this calendar month on a scope, optionally by one user.
pub async fn spent(db: impl PgExecutor<'_>, scope: Scope, user: Option<Uuid>) -> AppResult<f64> {
    Ok(sqlx::query_scalar(
        "SELECT COALESCE(SUM(COALESCE(credits_used, credits_estimated)), 0)::float8
         FROM generation_jobs
         WHERE billing_scope = $1 AND billing_scope_id = $2
           AND ($3::uuid IS NULL OR owner_id = $3)
           AND status <> 'failed'
           AND created_at >= date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'",
    )
    .bind(scope.kind_str())
    .bind(scope.id)
    .bind(user)
    .fetch_one(db)
    .await?)
}

pub async fn member_override(
    db: impl PgExecutor<'_>,
    key_id: Uuid,
    user: Uuid,
) -> AppResult<Option<f64>> {
    Ok(sqlx::query_scalar(
        "SELECT monthly_limit FROM provider_key_member_limits WHERE key_id = $1 AND user_id = $2",
    )
    .bind(key_id)
    .bind(user)
    .fetch_optional(db)
    .await?)
}

/// `None` removes the override (back to the key's default).
pub async fn set_member_limit(
    db: &PgPool,
    key_id: Uuid,
    user: Uuid,
    limit: Option<f64>,
) -> AppResult<()> {
    match limit {
        Some(limit) => {
            sqlx::query(
                "INSERT INTO provider_key_member_limits (key_id, user_id, monthly_limit)
                 VALUES ($1, $2, $3)
                 ON CONFLICT (key_id, user_id) DO UPDATE SET monthly_limit = EXCLUDED.monthly_limit",
            )
            .bind(key_id)
            .bind(user)
            .bind(limit)
            .execute(db)
            .await?;
        }
        None => {
            sqlx::query(
                "DELETE FROM provider_key_member_limits WHERE key_id = $1 AND user_id = $2",
            )
            .bind(key_id)
            .bind(user)
            .execute(db)
            .await?;
        }
    }
    Ok(())
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct MemberUsage {
    pub user_id: Uuid,
    pub display_name: String,
    pub email: String,
    pub role: String,
    pub spent: f64,
    /// Limit applied to this member (override, else the key default).
    pub monthly_limit: Option<f64>,
    pub overridden: bool,
}

/// Members of an organization or class with their spending on its key.
pub async fn member_usage(db: &PgPool, scope: Scope, key_id: Uuid) -> AppResult<Vec<MemberUsage>> {
    let members = match scope.kind {
        ScopeKind::Class => "SELECT user_id, role FROM class_members WHERE class_id = $1",
        ScopeKind::Organization => {
            "SELECT user_id, role FROM organization_members WHERE organization_id = $1"
        }
        ScopeKind::User => return Ok(vec![]),
    };
    Ok(sqlx::query_as(&format!(
        "SELECT u.id AS user_id, u.display_name, u.email, m.role,
            COALESCE((SELECT SUM(COALESCE(j.credits_used, j.credits_estimated))
                FROM generation_jobs j
                WHERE j.billing_scope = $2 AND j.billing_scope_id = $1 AND j.owner_id = u.id
                  AND j.status <> 'failed'
                  AND j.created_at >= date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
            ), 0)::float8 AS spent,
            COALESCE(l.monthly_limit, k.member_monthly_limit) AS monthly_limit,
            l.monthly_limit IS NOT NULL AS overridden
         FROM ({members}) m
         JOIN users u ON u.id = m.user_id
         JOIN provider_keys k ON k.id = $3
         LEFT JOIN provider_key_member_limits l ON l.key_id = k.id AND l.user_id = u.id
         ORDER BY m.role DESC, u.display_name"
    ))
    .bind(scope.id)
    .bind(scope.kind_str())
    .bind(key_id)
    .fetch_all(db)
    .await?)
}

/// A key the user may pay with, and what is left for them this month.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Source {
    pub scope: &'static str,
    pub scope_id: Uuid,
    pub name: String,
    pub hint: String,
    /// Credits the user can still spend this month (None: no cap).
    pub remaining: Option<f64>,
}

#[derive(FromRow)]
struct SourceRow {
    scope: String,
    scope_id: Uuid,
    name: String,
}

/// Payment sources available to a user: their own key, then the keys of
/// their classes, then of their organizations.
pub async fn sources(db: &PgPool, user: Uuid) -> AppResult<Vec<Source>> {
    let rows: Vec<SourceRow> = sqlx::query_as(
        "SELECT 'user' AS scope, k.user_id AS scope_id, 'Ma clé' AS name, 0 AS ord, k.created_at
             FROM provider_keys k WHERE k.user_id = $1
         UNION ALL
         SELECT 'class', c.id, c.name, 1, k.created_at
             FROM provider_keys k
             JOIN classes c ON c.id = k.class_id AND NOT c.archived
             LEFT JOIN class_members cm ON cm.class_id = c.id AND cm.user_id = $1
             LEFT JOIN organization_members om
                 ON om.organization_id = c.organization_id AND om.user_id = $1
                 AND om.role IN ('owner', 'admin')
             WHERE cm.user_id IS NOT NULL OR om.user_id IS NOT NULL
         UNION ALL
         SELECT 'organization', o.id, o.name, 2, k.created_at
             FROM provider_keys k
             JOIN organizations o ON o.id = k.organization_id
             JOIN organization_members om ON om.organization_id = o.id AND om.user_id = $1
         ORDER BY ord, created_at",
    )
    .bind(user)
    .fetch_all(db)
    .await?;

    let mut out = Vec::with_capacity(rows.len());
    for row in rows {
        let kind = match row.scope.as_str() {
            "user" => ScopeKind::User,
            "class" => ScopeKind::Class,
            _ => ScopeKind::Organization,
        };
        let scope = Scope {
            kind,
            id: row.scope_id,
        };
        let Some(key) = find_key(db, scope).await? else {
            continue;
        };
        let remaining = remaining_for(db, scope, &key, user).await?;
        out.push(Source {
            scope: scope.kind_str(),
            scope_id: scope.id,
            name: row.name,
            hint: key.hint,
            remaining,
        });
    }
    Ok(out)
}

async fn remaining_for(
    db: &PgPool,
    scope: Scope,
    key: &StoredKey,
    user: Uuid,
) -> AppResult<Option<f64>> {
    let mut remaining: Option<f64> = None;
    if let Some(limit) = key.monthly_limit {
        remaining = Some(limit - spent(db, scope, None).await?);
    }
    if scope.kind != ScopeKind::User {
        let member_limit = member_override(db, key.id, user)
            .await?
            .or(key.member_monthly_limit);
        if let Some(limit) = member_limit {
            let left = limit - spent(db, scope, Some(user)).await?;
            remaining = Some(remaining.map_or(left, |r| r.min(left)));
        }
    }
    Ok(remaining.map(|r| r.max(0.0)))
}

/// Whether `user` may pay with this scope's key.
pub async fn may_use(db: &PgPool, scope: Scope, user: Uuid) -> AppResult<bool> {
    Ok(sources(db, user)
        .await?
        .iter()
        .any(|s| s.scope_id == scope.id && s.scope == scope.kind_str()))
}

/// Locks the key and checks the monthly budgets for a new job costing
/// `estimate` credits. Call inside the transaction that inserts the job, so
/// concurrent requests cannot both pass the last remaining credits.
pub async fn lock_and_check(
    tx: &mut Transaction<'_, Postgres>,
    scope: Scope,
    user: Uuid,
    estimate: f64,
) -> AppResult<StoredKey> {
    let key: StoredKey = sqlx::query_as(&format!(
        "SELECT {KEY_COLUMNS} FROM provider_keys WHERE {} = $1 AND provider = $2 FOR UPDATE",
        scope.column()
    ))
    .bind(scope.id)
    .bind(PROVIDER)
    .fetch_optional(&mut **tx)
    .await?
    .ok_or_else(|| {
        AppError::Validation("aucune clé API n'est configurée pour cette source de paiement".into())
    })?;

    if let Some(limit) = key.monthly_limit {
        let spent = spent(&mut **tx, scope, None).await?;
        if spent + estimate > limit {
            return Err(budget_error(format!(
                "budget mensuel atteint pour cette clé ({spent:.0}/{limit:.0} crédits, génération estimée à {estimate:.0})"
            )));
        }
    }
    if scope.kind != ScopeKind::User {
        let member_limit = member_override(&mut **tx, key.id, user)
            .await?
            .or(key.member_monthly_limit);
        if let Some(limit) = member_limit {
            let spent = spent(&mut **tx, scope, Some(user)).await?;
            if spent + estimate > limit {
                return Err(budget_error(format!(
                    "votre budget mensuel est atteint ({spent:.0}/{limit:.0} crédits, génération estimée à {estimate:.0})"
                )));
            }
        }
    }
    Ok(key)
}

fn budget_error(message: String) -> AppError {
    AppError::BudgetExceeded(message)
}
