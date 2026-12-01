-- GraphLabs workspace features: gallery privacy, default AI model preferences,
-- AI Studio right-sidebar chat, and Battle Prompt (Mode 1 & Mode 2).

ALTER TABLE users
    ADD COLUMN gallery_public         BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN default_image_model    TEXT NOT NULL DEFAULT 'flux-kontext-pro',
    ADD COLUMN default_video_model    TEXT NOT NULL DEFAULT 'veo3-fast',
    ADD COLUMN default_upscale_model  TEXT NOT NULL DEFAULT 'image-upscale';

ALTER TABLE media
    ADD COLUMN is_public BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX media_owner_public_idx ON media (owner_id, is_public, created_at DESC);

-- AI Studio right-sidebar chat history ----------------------------------------

CREATE TABLE chat_messages (
    id               UUID PRIMARY KEY,
    user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_id       UUID REFERENCES projects(id) ON DELETE CASCADE,
    role             TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content          TEXT NOT NULL,
    suggested_prompt TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX chat_messages_user_project_idx ON chat_messages (user_id, project_id, created_at);

-- Battle Prompt (Mode 1: guess_prompt, Mode 2: brief_vote) --------------------

CREATE TABLE battle_sessions (
    id               UUID PRIMARY KEY,
    class_id         UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    created_by       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mode             TEXT NOT NULL CHECK (mode IN ('guess_prompt', 'brief_vote')),
    title            TEXT NOT NULL,
    status           TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'voting', 'finished')),
    round_number     INT NOT NULL DEFAULT 1,
    target_prompt    TEXT,
    target_image_url TEXT,
    brief            TEXT,
    challenger_a_id  UUID REFERENCES users(id) ON DELETE SET NULL,
    challenger_b_id  UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX battle_sessions_class_idx ON battle_sessions (class_id, created_at DESC);

CREATE TABLE battle_entries (
    id           UUID PRIMARY KEY,
    battle_id    UUID NOT NULL REFERENCES battle_sessions(id) ON DELETE CASCADE,
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    prompt       TEXT NOT NULL DEFAULT '',
    media_id     UUID REFERENCES media(id) ON DELETE SET NULL,
    image_url    TEXT,
    ai_score     INT,
    ai_feedback  TEXT,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (battle_id, user_id)
);
CREATE INDEX battle_entries_battle_idx ON battle_entries (battle_id, submitted_at);

CREATE TABLE battle_votes (
    battle_id  UUID NOT NULL REFERENCES battle_sessions(id) ON DELETE CASCADE,
    voter_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    entry_id   UUID NOT NULL REFERENCES battle_entries(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (battle_id, voter_id)
);
CREATE INDEX battle_votes_entry_idx ON battle_votes (entry_id);
