-- Layered image documents (Layer studio). The document itself (layers,
-- pixels, masks) is an opaque JSON blob in storage; the row holds metadata.
CREATE TABLE documents (
    id            UUID PRIMARY KEY,
    project_id    UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    owner_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name          TEXT NOT NULL,
    width         INT NOT NULL CHECK (width BETWEEN 1 AND 16384),
    height        INT NOT NULL CHECK (height BETWEEN 1 AND 16384),
    content_key   TEXT UNIQUE,
    content_size  BIGINT NOT NULL DEFAULT 0,
    thumbnail_key TEXT UNIQUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX documents_project_idx ON documents (project_id, updated_at DESC);
