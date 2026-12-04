-- Per-user UI appearance preferences (global mode/skin/overrides + per-app overrides).
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS ui_preferences JSONB NOT NULL DEFAULT '{}'::jsonb;
