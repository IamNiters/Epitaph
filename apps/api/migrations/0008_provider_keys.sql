-- Provider API keys (bring your own key) and monthly credit budgets.
-- A key belongs to exactly one user, organization or class. Generation jobs
-- record which key paid and how many credits they cost.

CREATE TABLE provider_keys (
    id                    UUID PRIMARY KEY,
    user_id               UUID REFERENCES users(id) ON DELETE CASCADE,
    organization_id       UUID REFERENCES organizations(id) ON DELETE CASCADE,
    class_id              UUID REFERENCES classes(id) ON DELETE CASCADE,
    provider              TEXT NOT NULL DEFAULT 'kie' CHECK (provider IN ('kie')),
    ciphertext            BYTEA NOT NULL,
    nonce                 BYTEA NOT NULL,
    hint                  TEXT NOT NULL,
    -- Monthly credit cap for everything paid by this key (NULL: no cap).
    monthly_limit         DOUBLE PRECISION CHECK (monthly_limit >= 0),
    -- Default monthly cap per member for organization/class keys.
    member_monthly_limit  DOUBLE PRECISION CHECK (member_monthly_limit >= 0),
    created_by            UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (num_nonnulls(user_id, organization_id, class_id) = 1)
);
CREATE UNIQUE INDEX provider_keys_user_idx ON provider_keys (user_id, provider) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX provider_keys_org_idx ON provider_keys (organization_id, provider) WHERE organization_id IS NOT NULL;
CREATE UNIQUE INDEX provider_keys_class_idx ON provider_keys (class_id, provider) WHERE class_id IS NOT NULL;

-- Per-member override of `member_monthly_limit`.
CREATE TABLE provider_key_member_limits (
    key_id         UUID NOT NULL REFERENCES provider_keys(id) ON DELETE CASCADE,
    user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    monthly_limit  DOUBLE PRECISION NOT NULL CHECK (monthly_limit >= 0),
    PRIMARY KEY (key_id, user_id)
);

-- Who paid ("user" | "organization" | "class" + id) survives key replacement,
-- so a new key keeps the month's spending history.
ALTER TABLE generation_jobs
    ADD COLUMN billing_scope      TEXT CHECK (billing_scope IN ('user', 'organization', 'class')),
    ADD COLUMN billing_scope_id   UUID,
    ADD COLUMN key_id             UUID REFERENCES provider_keys(id) ON DELETE SET NULL,
    ADD COLUMN credits_estimated  DOUBLE PRECISION NOT NULL DEFAULT 0,
    ADD COLUMN credits_used       DOUBLE PRECISION;

CREATE INDEX generation_jobs_billing_idx
    ON generation_jobs (billing_scope, billing_scope_id, created_at);
