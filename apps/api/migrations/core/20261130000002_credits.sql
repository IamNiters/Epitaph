-- Crédits : comptes, registre append-only et plafonds par étudiant.
--
-- Modèle :
-- * les crédits sont des unités entières (pas des euros) ;
-- * l'organisation reçoit des crédits (grant), l'intervenant les répartit
--   vers des classes, des workspaces ou des étudiants (allocate / reclaim) ;
-- * une génération débite (spend) le compte du workspace s'il est en mode
--   partagé, ou le compte personnel de l'étudiant sinon (règle choisie par
--   l'intervenant, côté base studio) ; un échec rembourse (refund) ;
-- * dans un workspace partagé, un plafond par étudiant peut limiter sa part.
--
-- Les soldes ne sont jamais modifiés directement : seul l'ajout d'une
-- transaction les fait évoluer, dans la même transaction SQL, et la base
-- refuse tout solde négatif ou dépassement de plafond.

CREATE TABLE credit_accounts (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  organization_id  uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  owner_type       text NOT NULL CHECK (owner_type IN ('organization', 'class', 'workspace', 'user')),
  -- Identifiant dans la base propriétaire (learning, studio ou core). Pas de
  -- clé étrangère entre bases : la cohérence est assurée par les services.
  owner_id         uuid NOT NULL,
  balance          bigint NOT NULL DEFAULT 0 CHECK (balance >= 0),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, owner_type, owner_id),
  UNIQUE (organization_id, id),
  CHECK (owner_type <> 'organization' OR owner_id = organization_id)
);
CREATE TRIGGER credit_accounts_touch BEFORE UPDATE ON credit_accounts
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

CREATE TABLE credit_spending_caps (
  organization_id  uuid NOT NULL,
  account_id       uuid NOT NULL,
  user_id          uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  cap              bigint NOT NULL CHECK (cap >= 0),
  spent            bigint NOT NULL DEFAULT 0 CHECK (spent >= 0),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, user_id),
  FOREIGN KEY (organization_id, account_id)
    REFERENCES credit_accounts (organization_id, id) ON DELETE CASCADE
);
CREATE TRIGGER credit_spending_caps_touch BEFORE UPDATE ON credit_spending_caps
  FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

CREATE TABLE credit_transactions (
  id                   uuid PRIMARY KEY DEFAULT uuidv7(),
  organization_id      uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  kind                 text NOT NULL CHECK (kind IN ('grant', 'allocate', 'reclaim', 'spend', 'refund')),
  from_account_id      uuid,
  to_account_id        uuid,
  amount               bigint NOT NULL CHECK (amount > 0),
  -- Qui a déclenché l'opération (intervenant, étudiant, système).
  actor_user_id        uuid REFERENCES users (id) ON DELETE SET NULL,
  -- Étudiant à qui la dépense est imputée (plafonds, suivi par étudiant).
  beneficiary_user_id  uuid REFERENCES users (id) ON DELETE SET NULL,
  -- Objet métier lié, par ex. ('generation', <id dans la base studio>).
  reference_type       text,
  reference_id         uuid,
  idempotency_key      text NOT NULL,
  note                 text CHECK (length(note) <= 500),
  created_at           timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, idempotency_key),
  FOREIGN KEY (organization_id, from_account_id) REFERENCES credit_accounts (organization_id, id),
  FOREIGN KEY (organization_id, to_account_id) REFERENCES credit_accounts (organization_id, id),
  CHECK (from_account_id IS DISTINCT FROM to_account_id),
  CHECK (
    CASE kind
      WHEN 'grant'    THEN from_account_id IS NULL AND to_account_id IS NOT NULL
      WHEN 'allocate' THEN from_account_id IS NOT NULL AND to_account_id IS NOT NULL
      WHEN 'reclaim'  THEN from_account_id IS NOT NULL AND to_account_id IS NOT NULL
      WHEN 'spend'    THEN from_account_id IS NOT NULL AND to_account_id IS NULL
      WHEN 'refund'   THEN from_account_id IS NULL AND to_account_id IS NOT NULL
                           AND reference_id IS NOT NULL
    END
  )
);
CREATE INDEX credit_transactions_from_idx ON credit_transactions (from_account_id, created_at);
CREATE INDEX credit_transactions_to_idx ON credit_transactions (to_account_id, created_at);
CREATE INDEX credit_transactions_beneficiary_idx
  ON credit_transactions (organization_id, beneficiary_user_id, created_at);
CREATE INDEX credit_transactions_reference_idx ON credit_transactions (reference_type, reference_id);

-- Application d'une transaction aux soldes et plafonds -----------------------
-- SECURITY DEFINER : le rôle applicatif n'a pas le droit de modifier un solde
-- lui-même, seul ce déclencheur le fait. Les politiques RLS s'appliquent
-- toujours (FORCE), donc uniquement dans l'organisation courante.
CREATE FUNCTION app.apply_credit_transaction() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE
  affected int;
BEGIN
  IF NEW.from_account_id IS NOT NULL THEN
    UPDATE credit_accounts SET balance = balance - NEW.amount
     WHERE id = NEW.from_account_id AND organization_id = NEW.organization_id;
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected <> 1 THEN
      RAISE EXCEPTION 'compte débité introuvable' USING ERRCODE = 'foreign_key_violation';
    END IF;
  END IF;

  IF NEW.to_account_id IS NOT NULL THEN
    UPDATE credit_accounts SET balance = balance + NEW.amount
     WHERE id = NEW.to_account_id AND organization_id = NEW.organization_id;
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected <> 1 THEN
      RAISE EXCEPTION 'compte crédité introuvable' USING ERRCODE = 'foreign_key_violation';
    END IF;
  END IF;

  IF NEW.beneficiary_user_id IS NOT NULL THEN
    IF NEW.kind = 'spend' THEN
      UPDATE credit_spending_caps SET spent = spent + NEW.amount
       WHERE account_id = NEW.from_account_id AND user_id = NEW.beneficiary_user_id;
      IF EXISTS (
        SELECT 1 FROM credit_spending_caps
         WHERE account_id = NEW.from_account_id AND user_id = NEW.beneficiary_user_id
           AND spent > cap
      ) THEN
        RAISE EXCEPTION 'plafond de crédits de l''étudiant atteint'
          USING ERRCODE = 'check_violation', CONSTRAINT = 'credit_spending_cap_exceeded';
      END IF;
    ELSIF NEW.kind = 'refund' THEN
      UPDATE credit_spending_caps SET spent = greatest(spent - NEW.amount, 0)
       WHERE account_id = NEW.to_account_id AND user_id = NEW.beneficiary_user_id;
    END IF;
  END IF;

  RETURN NEW;
END $$;

CREATE TRIGGER credit_transactions_apply AFTER INSERT ON credit_transactions
  FOR EACH ROW EXECUTE FUNCTION app.apply_credit_transaction();

-- Registre append-only : aucune modification ni suppression, même par erreur.
CREATE FUNCTION app.forbid_mutation() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% est en ajout seul', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END $$;

CREATE TRIGGER credit_transactions_append_only
  BEFORE UPDATE OR DELETE ON credit_transactions
  FOR EACH ROW EXECUTE FUNCTION app.forbid_mutation();

-- RLS -------------------------------------------------------------------------
ALTER TABLE credit_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_accounts FORCE ROW LEVEL SECURITY;
CREATE POLICY credit_accounts_read ON credit_accounts FOR SELECT
  USING (organization_id = app.current_organization_id());
-- Un compte se crée toujours vide ; il n'est alimenté que par le registre.
CREATE POLICY credit_accounts_create ON credit_accounts FOR INSERT
  WITH CHECK (organization_id = app.current_organization_id() AND balance = 0);
CREATE POLICY credit_accounts_apply ON credit_accounts FOR UPDATE
  USING (organization_id = app.current_organization_id())
  WITH CHECK (organization_id = app.current_organization_id());

ALTER TABLE credit_spending_caps ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_spending_caps FORCE ROW LEVEL SECURITY;
CREATE POLICY credit_spending_caps_tenant ON credit_spending_caps
  USING (organization_id = app.current_organization_id())
  WITH CHECK (organization_id = app.current_organization_id());

ALTER TABLE credit_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_transactions FORCE ROW LEVEL SECURITY;
CREATE POLICY credit_transactions_tenant ON credit_transactions
  USING (organization_id = app.current_organization_id())
  WITH CHECK (organization_id = app.current_organization_id());

-- Droits du rôle applicatif : jamais d'UPDATE sur les soldes ni le registre.
GRANT SELECT, INSERT ON credit_accounts TO epitaph_api;
GRANT SELECT, INSERT, DELETE ON credit_spending_caps TO epitaph_api;
GRANT UPDATE (cap) ON credit_spending_caps TO epitaph_api;
GRANT SELECT, INSERT ON credit_transactions TO epitaph_api;
