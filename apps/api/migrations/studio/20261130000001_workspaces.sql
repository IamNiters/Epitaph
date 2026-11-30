-- Base « studio » : projets, workspaces collaboratifs, graphe de nœuds,
-- générations IA, médias et commentaires.
--
-- Mêmes conventions de sécurité que la base core : rôle applicatif
-- `epitaph_api` sans privilège de contournement, RLS forcée sur chaque table,
-- contexte `app.organization_id` / `app.user_id` posé par transaction.
--
-- Les identifiants venant d'autres bases (utilisateurs, classes, comptes de
-- crédits) sont stockés sans clé étrangère : chaque base reste autonome.

CREATE SCHEMA app;

CREATE FUNCTION app.current_organization_id() RETURNS uuid
LANGUAGE sql STABLE
AS $$ SELECT nullif(current_setting('app.organization_id', true), '')::uuid $$;

CREATE FUNCTION app.current_user_id() RETURNS uuid
LANGUAGE sql STABLE
AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

CREATE FUNCTION app.touch_updated_at() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

GRANT USAGE ON SCHEMA app TO epitaph_api;

-- Projets ---------------------------------------------------------------------
CREATE TABLE projects (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  organization_id  uuid NOT NULL,
  -- Classe de rattachement (base learning), facultative pour un projet libre.
  class_id         uuid,
  title            text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  description      text CHECK (length(description) <= 5000),
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  archived_at      timestamptz,
  UNIQUE (organization_id, id)
);
CREATE INDEX projects_org_class_idx ON projects (organization_id, class_id);
CREATE TRIGGER projects_touch BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

-- Workspaces --------------------------------------------------------------------
-- Un workspace est un canevas partagé en temps réel. `version` est le numéro
-- de la dernière opération appliquée (voir workspace_operations).
CREATE TABLE workspaces (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  organization_id  uuid NOT NULL,
  project_id       uuid NOT NULL,
  name             text NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
  -- Règle de facturation choisie par l'intervenant :
  -- 'shared'   → le compte de crédits du workspace paie ;
  -- 'personal' → le compte personnel de l'étudiant qui génère paie.
  billing_mode     text NOT NULL DEFAULT 'shared' CHECK (billing_mode IN ('shared', 'personal')),
  version          bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  archived_at      timestamptz,
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, project_id)
    REFERENCES projects (organization_id, id) ON DELETE CASCADE
);
CREATE INDEX workspaces_project_idx ON workspaces (organization_id, project_id);
CREATE TRIGGER workspaces_touch BEFORE UPDATE ON workspaces
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

-- Membres d'un workspace. 'supervisor' = intervenant : il modifie comme un
-- éditeur et peut en plus modérer (supprimer, verrouiller, commenter).
CREATE TABLE workspace_members (
  organization_id  uuid NOT NULL,
  workspace_id     uuid NOT NULL,
  user_id          uuid NOT NULL,
  role             text NOT NULL CHECK (role IN ('supervisor', 'editor', 'viewer')),
  added_by         uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id),
  FOREIGN KEY (organization_id, workspace_id)
    REFERENCES workspaces (organization_id, id) ON DELETE CASCADE
);
CREATE INDEX workspace_members_user_idx ON workspace_members (organization_id, user_id);

-- Graphe ------------------------------------------------------------------------
CREATE TABLE nodes (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  organization_id  uuid NOT NULL,
  workspace_id     uuid NOT NULL,
  kind             text NOT NULL CHECK (kind IN (
                     'prompt', 'image_input', 'video_input', 'image_generator',
                     'video_generator', 'assistant', 'comment', 'note', 'group')),
  -- Groupe parent éventuel (nœud de type 'group' du même workspace).
  parent_id        uuid,
  position_x       double precision NOT NULL DEFAULT 0,
  position_y       double precision NOT NULL DEFAULT 0,
  width            double precision CHECK (width > 0),
  height           double precision CHECK (height > 0),
  z_index          integer NOT NULL DEFAULT 0,
  -- Paramètres propres au type (modèle, ratio, durée…). Validés par l'API.
  settings         jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(settings) = 'object'),
  -- Verrou de modération posé par un superviseur.
  locked_by        uuid,
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  UNIQUE (workspace_id, id),
  FOREIGN KEY (organization_id, workspace_id)
    REFERENCES workspaces (organization_id, id) ON DELETE CASCADE,
  FOREIGN KEY (workspace_id, parent_id)
    REFERENCES nodes (workspace_id, id) ON DELETE SET NULL (parent_id),
  CHECK (parent_id IS DISTINCT FROM id)
);
CREATE INDEX nodes_workspace_idx ON nodes (workspace_id);
CREATE TRIGGER nodes_touch BEFORE UPDATE ON nodes
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

-- Texte co-écrit d'un nœud (prompt, note…), au format Yjs : `state` est
-- l'état complet encodé, compacté périodiquement par l'API.
CREATE TABLE node_texts (
  organization_id  uuid NOT NULL,
  node_id          uuid NOT NULL,
  field            text NOT NULL CHECK (field ~ '^[a-z][a-z0-9_]{0,63}$'),
  state            bytea NOT NULL,
  updated_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (node_id, field),
  FOREIGN KEY (organization_id, node_id)
    REFERENCES nodes (organization_id, id) ON DELETE CASCADE
);
CREATE TRIGGER node_texts_touch BEFORE UPDATE ON node_texts
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

CREATE TABLE edges (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  organization_id  uuid NOT NULL,
  workspace_id     uuid NOT NULL,
  source_node_id   uuid NOT NULL,
  source_handle    text,
  target_node_id   uuid NOT NULL,
  target_handle    text,
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, workspace_id)
    REFERENCES workspaces (organization_id, id) ON DELETE CASCADE,
  -- Les deux extrémités appartiennent au même workspace que le lien.
  FOREIGN KEY (workspace_id, source_node_id) REFERENCES nodes (workspace_id, id) ON DELETE CASCADE,
  FOREIGN KEY (workspace_id, target_node_id) REFERENCES nodes (workspace_id, id) ON DELETE CASCADE,
  CHECK (source_node_id <> target_node_id)
);
CREATE UNIQUE INDEX edges_unique_connection_idx ON edges (
  source_node_id, coalesce(source_handle, ''), target_node_id, coalesce(target_handle, ''));
CREATE INDEX edges_workspace_idx ON edges (workspace_id);
CREATE INDEX edges_target_idx ON edges (target_node_id);

-- Journal des opérations appliquées par le serveur, dans l'ordre. Sert à la
-- resynchronisation des clients, à l'historique et à l'audit de modération.
CREATE TABLE workspace_operations (
  organization_id  uuid NOT NULL,
  workspace_id     uuid NOT NULL,
  seq              bigint NOT NULL CHECK (seq > 0),
  actor_user_id    uuid NOT NULL,
  -- 'moderation' marque les actions d'un superviseur sur le travail d'autrui.
  category         text NOT NULL DEFAULT 'edit' CHECK (category IN ('edit', 'moderation', 'system')),
  operation        jsonb NOT NULL CHECK (jsonb_typeof(operation) = 'object'),
  created_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, seq),
  FOREIGN KEY (organization_id, workspace_id)
    REFERENCES workspaces (organization_id, id) ON DELETE CASCADE
);

-- Médias ------------------------------------------------------------------------
CREATE TABLE assets (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  organization_id  uuid NOT NULL,
  workspace_id     uuid,
  kind             text NOT NULL CHECK (kind IN ('image', 'video')),
  source           text NOT NULL CHECK (source IN ('upload', 'generation')),
  -- Clé dans le stockage objet ; jamais une URL publique permanente.
  storage_key      text NOT NULL UNIQUE,
  mime_type        text NOT NULL,
  byte_size        bigint NOT NULL CHECK (byte_size >= 0),
  sha256           bytea CHECK (octet_length(sha256) = 32),
  width            integer CHECK (width > 0),
  height           integer CHECK (height > 0),
  duration_ms      integer CHECK (duration_ms > 0),
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, workspace_id)
    REFERENCES workspaces (organization_id, id) ON DELETE SET NULL (workspace_id)
);
CREATE INDEX assets_workspace_idx ON assets (organization_id, workspace_id, created_at DESC);

-- Générations ---------------------------------------------------------------------
-- Une génération est exécutée par un fournisseur externe (Kie). Tant qu'elle
-- est active, le nœud qui l'a lancée ne peut pas être supprimé (voir plus bas).
CREATE TABLE generations (
  id                  uuid PRIMARY KEY DEFAULT uuidv7(),
  organization_id     uuid NOT NULL,
  workspace_id        uuid,
  -- Conservé après suppression du nœud (galerie, historique), d'où SET NULL.
  node_id             uuid,
  requested_by        uuid NOT NULL,
  kind                text NOT NULL CHECK (kind IN ('image', 'video')),
  provider            text NOT NULL CHECK (provider IN ('kie')),
  provider_task_id    text,
  model               text NOT NULL,
  -- Paramètres envoyés au fournisseur (sans aucune clé d'API).
  parameters          jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(parameters) = 'object'),
  status              text NOT NULL DEFAULT 'queued' CHECK (status IN (
                        'queued', 'submitted', 'running', 'succeeded', 'failed', 'cancelled')),
  -- Crédits débités (base core) et transaction correspondante.
  credits_charged     bigint NOT NULL DEFAULT 0 CHECK (credits_charged >= 0),
  credit_account_id   uuid,
  credit_transaction_id uuid,
  error_code          text,
  error_message       text CHECK (length(error_message) <= 2000),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  completed_at        timestamptz,
  UNIQUE (provider, provider_task_id),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, workspace_id)
    REFERENCES workspaces (organization_id, id) ON DELETE SET NULL (workspace_id),
  FOREIGN KEY (organization_id, node_id)
    REFERENCES nodes (organization_id, id) ON DELETE SET NULL (node_id),
  CHECK ((status IN ('succeeded', 'failed', 'cancelled')) = (completed_at IS NOT NULL))
);
CREATE INDEX generations_active_node_idx ON generations (node_id)
  WHERE status IN ('queued', 'submitted', 'running');
CREATE INDEX generations_gallery_idx ON generations (organization_id, requested_by, created_at DESC);
CREATE INDEX generations_workspace_idx ON generations (organization_id, workspace_id, created_at DESC);
CREATE TRIGGER generations_touch BEFORE UPDATE ON generations
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

CREATE TABLE generation_outputs (
  organization_id  uuid NOT NULL,
  generation_id    uuid NOT NULL,
  position         smallint NOT NULL CHECK (position >= 0),
  asset_id         uuid NOT NULL,
  PRIMARY KEY (generation_id, position),
  FOREIGN KEY (organization_id, generation_id)
    REFERENCES generations (organization_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, asset_id)
    REFERENCES assets (organization_id, id) ON DELETE RESTRICT
);

-- Règle métier : pas de suppression d'un nœud tant qu'une génération qu'il a
-- commandée est active. Appliquée par la base, quel que soit le chemin
-- (suppression directe, cascade depuis le workspace ou le projet).
CREATE FUNCTION app.forbid_delete_node_with_active_generation() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM generations
     WHERE node_id = OLD.id AND status IN ('queued', 'submitted', 'running')
  ) THEN
    RAISE EXCEPTION 'le nœud % a une génération en cours', OLD.id
      USING ERRCODE = 'restrict_violation', CONSTRAINT = 'node_has_active_generation';
  END IF;
  RETURN OLD;
END $$;

CREATE TRIGGER nodes_forbid_delete_while_generating BEFORE DELETE ON nodes
  FOR EACH ROW EXECUTE FUNCTION app.forbid_delete_node_with_active_generation();

-- Commentaires ----------------------------------------------------------------------
CREATE TABLE comments (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  organization_id  uuid NOT NULL,
  workspace_id     uuid NOT NULL,
  node_id          uuid,
  parent_id        uuid REFERENCES comments (id) ON DELETE CASCADE,
  author_id        uuid NOT NULL,
  body             text NOT NULL CHECK (length(body) BETWEEN 1 AND 5000),
  resolved_by      uuid,
  resolved_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, workspace_id)
    REFERENCES workspaces (organization_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, node_id)
    REFERENCES nodes (organization_id, id) ON DELETE SET NULL (node_id),
  CHECK ((resolved_by IS NULL) = (resolved_at IS NULL))
);
CREATE INDEX comments_workspace_idx ON comments (workspace_id, created_at);
CREATE TRIGGER comments_touch BEFORE UPDATE ON comments
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

-- RLS : isolation stricte par organisation sur toutes les tables -------------------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'projects', 'workspaces', 'workspace_members', 'nodes', 'node_texts', 'edges',
    'workspace_operations', 'assets', 'generations', 'generation_outputs', 'comments'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (organization_id = app.current_organization_id()) '
      'WITH CHECK (organization_id = app.current_organization_id())',
      t || '_tenant', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO epitaph_api', t);
  END LOOP;
END $$;

-- Le journal d'opérations est en ajout seul.
CREATE FUNCTION app.forbid_mutation() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% est en ajout seul', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END $$;

CREATE TRIGGER workspace_operations_append_only
  BEFORE UPDATE ON workspace_operations
  FOR EACH ROW EXECUTE FUNCTION app.forbid_mutation();
REVOKE UPDATE, DELETE ON workspace_operations FROM epitaph_api;
