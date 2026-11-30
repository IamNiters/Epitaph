-- Base « core » : organisations, utilisateurs, appartenances.
--
-- Conventions de sécurité (communes à toutes les bases EPITAPH) :
-- * l'API se connecte avec le rôle `epitaph_api`, qui ne possède aucune table
--   et n'a pas BYPASSRLS ;
-- * chaque table liée à une organisation porte `organization_id`, active et
--   FORCE la Row Level Security ;
-- * le contexte est posé par transaction (`SET LOCAL` via set_config) :
--   `app.organization_id` et `app.user_id`. Sans contexte, aucune ligne n'est
--   visible (échec fermé).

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

-- Utilisateurs ----------------------------------------------------------------
-- Une personne est globale : elle peut appartenir à plusieurs organisations.
-- L'identité (mot de passe, SSO) est gérée par Keycloak ; on ne stocke ici que
-- le lien vers le sujet OIDC et un profil minimal.
CREATE TABLE users (
  id             uuid PRIMARY KEY DEFAULT uuidv7(),
  oidc_issuer    text NOT NULL,
  oidc_subject   text NOT NULL,
  email          text NOT NULL,
  display_name   text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  disabled_at    timestamptz,
  UNIQUE (oidc_issuer, oidc_subject)
);
CREATE INDEX users_email_idx ON users (lower(email));
CREATE TRIGGER users_touch BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

-- Organisations ---------------------------------------------------------------
CREATE TABLE organizations (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  slug        text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
  kind        text NOT NULL CHECK (kind IN ('school', 'company', 'personal')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER organizations_touch BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

-- Appartenances -----------------------------------------------------------------
-- Rôle au niveau de l'organisation. Les rôles plus fins (intervenant d'une
-- classe, superviseur d'un workspace) vivent dans les bases concernées.
CREATE TABLE memberships (
  organization_id  uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  user_id          uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  role             text NOT NULL CHECK (role IN ('owner', 'admin', 'teacher', 'student', 'member')),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  suspended_at     timestamptz,
  PRIMARY KEY (organization_id, user_id)
);
CREATE INDEX memberships_user_idx ON memberships (user_id);
CREATE TRIGGER memberships_touch BEFORE UPDATE ON memberships
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships FORCE ROW LEVEL SECURITY;
-- Les membres de l'organisation courante, plus ses propres appartenances
-- (pour lister « mes organisations » avant d'en choisir une).
CREATE POLICY memberships_read ON memberships FOR SELECT
  USING (organization_id = app.current_organization_id() OR user_id = app.current_user_id());
CREATE POLICY memberships_write ON memberships FOR ALL
  USING (organization_id = app.current_organization_id())
  WITH CHECK (organization_id = app.current_organization_id());

-- RLS active mais non forcée : le rôle propriétaire (provisioning des
-- organisations) n'y est pas soumis, le rôle applicatif l'est.
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY organizations_read ON organizations FOR SELECT
  USING (
    id = app.current_organization_id()
    OR id IN (SELECT organization_id FROM memberships WHERE user_id = app.current_user_id())
  );
CREATE POLICY organizations_update ON organizations FOR UPDATE
  USING (id = app.current_organization_id())
  WITH CHECK (id = app.current_organization_id());
-- Pas de politique ni de droit INSERT/DELETE pour le rôle applicatif : la
-- création d'organisation passe par un processus d'administration dédié.

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;
-- Un utilisateur voit son profil et ceux des membres de l'organisation courante.
CREATE POLICY users_self_or_same_org ON users
  USING (
    id = app.current_user_id()
    OR id IN (SELECT user_id FROM memberships)
  );
-- Création et mise à jour du profil uniquement par l'intéressé (provisioning
-- au premier login, avec app.user_id posé sur l'id qui sera inséré).
CREATE POLICY users_self_write ON users FOR INSERT WITH CHECK (id = app.current_user_id());
CREATE POLICY users_self_update ON users FOR UPDATE
  USING (id = app.current_user_id()) WITH CHECK (id = app.current_user_id());

GRANT SELECT, INSERT, UPDATE ON users TO epitaph_api;
GRANT SELECT, UPDATE ON organizations TO epitaph_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON memberships TO epitaph_api;
