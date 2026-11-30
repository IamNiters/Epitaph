CREATE TABLE workflows (
    id         UUID PRIMARY KEY,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    graph      JSONB NOT NULL CHECK (
        jsonb_typeof(graph) = 'object'
        AND graph ? 'nodes' AND jsonb_typeof(graph->'nodes') = 'array'
        AND graph ? 'edges' AND jsonb_typeof(graph->'edges') = 'array'
    ),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX workflows_project_idx ON workflows (project_id, updated_at DESC, id);
