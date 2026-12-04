-- Classmates invited by a workflow's owner: `viewer` watches it live,
-- `editor` also edits it. Independent of gallery and media visibility.
CREATE TABLE workflow_collaborators (
    workflow_id UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role        TEXT NOT NULL CHECK (role IN ('viewer', 'editor')),
    invited_by  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (workflow_id, user_id)
);
CREATE INDEX workflow_collaborators_user_idx ON workflow_collaborators (user_id);
