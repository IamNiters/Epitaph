//! Tests des migrations et des règles de sécurité sur un vrai PostgreSQL.
//!
//! Nécessite `TEST_DATABASE_URL`, l'URL d'un superutilisateur (la CI la
//! fournit). Sans elle, ces tests sont ignorés avec un message, sauf en CI
//! où ils échouent.
//!
//! Chaque test crée ses propres bases jetables `epitaph_test_*`. Les rôles
//! `epitaph_owner` et `epitaph_api` sont empruntés via `SET ROLE` depuis la
//! connexion superutilisateur : aucun mot de passe n'est créé ni modifié, et
//! la RLS s'applique exactement comme pour l'API.

use epitaph_api::adapters::postgres::{CORE_MIGRATOR, STUDIO_MIGRATOR, Scope, begin_scoped};
use sqlx::migrate::Migrator;
use sqlx::postgres::{PgConnectOptions, PgPool, PgPoolOptions};
use sqlx::{AssertSqlSafe, Executor, Row};
use uuid::Uuid;

struct TestDb {
    admin: PgPool,
    name: String,
    /// Superutilisateur sur la base de test (amorçage hors RLS).
    root: PgPool,
    /// Rôle applicatif : soumis à la RLS.
    api: PgPool,
}

impl TestDb {
    async fn create(label: &str, migrator: &Migrator) -> Option<Self> {
        let Ok(url) = std::env::var("TEST_DATABASE_URL") else {
            // En CI, ignorer ces tests masquerait une régression de sécurité.
            assert!(
                std::env::var_os("CI").is_none(),
                "TEST_DATABASE_URL est obligatoire en CI"
            );
            eprintln!("TEST_DATABASE_URL absent : test PostgreSQL ignoré");
            return None;
        };
        let base: PgConnectOptions = url.parse().expect("TEST_DATABASE_URL valide");
        let admin = PgPoolOptions::new()
            .max_connections(2)
            .connect_with(base.clone())
            .await
            .expect("connexion superutilisateur");

        // Les rôles sont globaux au cluster : création sérialisée entre tests.
        let mut conn = admin.acquire().await.unwrap();
        conn.execute("SELECT pg_advisory_lock(727301)")
            .await
            .unwrap();
        for role in ["epitaph_owner", "epitaph_api"] {
            sqlx::raw_sql(AssertSqlSafe(format!(
                "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{role}') \
                     THEN CREATE ROLE {role} NOLOGIN; END IF; END $$"
            )))
            .execute(&mut *conn)
            .await
            .unwrap();
        }
        conn.execute("SELECT pg_advisory_unlock(727301)")
            .await
            .unwrap();
        drop(conn);

        let name = format!("epitaph_test_{label}_{}", Uuid::new_v4().simple());
        sqlx::raw_sql(AssertSqlSafe(format!(
            "CREATE DATABASE {name} OWNER epitaph_owner"
        )))
        .execute(&admin)
        .await
        .unwrap();

        let pool_as = |role: Option<&'static str>| {
            PgPoolOptions::new()
                .max_connections(4)
                .after_connect(move |conn, _| {
                    Box::pin(async move {
                        if let Some(role) = role {
                            sqlx::raw_sql(AssertSqlSafe(format!("SET ROLE {role}")))
                                .execute(&mut *conn)
                                .await?;
                        }
                        Ok(())
                    })
                })
                .connect_lazy_with(base.clone().database(&name))
        };

        let owner = pool_as(Some("epitaph_owner"));
        migrator.run(&owner).await.expect("migrations");
        // Relancer les migrations ne doit rien changer.
        migrator.run(&owner).await.expect("migrations idempotentes");
        owner.close().await;

        Some(Self {
            root: pool_as(None),
            api: pool_as(Some("epitaph_api")),
            admin,
            name,
        })
    }

    /// Supprime la base de test. `WITH (FORCE)` coupe les connexions encore
    /// ouvertes (y compris une transaction en cours dans le test), donc on
    /// n'attend pas la fermeture des pools, qui pourrait bloquer.
    async fn drop(self) {
        sqlx::raw_sql(AssertSqlSafe(format!(
            "DROP DATABASE {} WITH (FORCE)",
            self.name
        )))
        .execute(&self.admin)
        .await
        .unwrap();
    }
}

fn scope(org: Uuid, user: Uuid) -> Scope {
    Scope {
        organization_id: Some(org),
        user_id: user,
    }
}

fn sql_state(err: &sqlx::Error) -> String {
    err.as_database_error()
        .and_then(|e| e.code())
        .map(|c| c.into_owned())
        .unwrap_or_else(|| panic!("erreur SQL attendue, obtenu : {err}"))
}

// ---------------------------------------------------------------------------
// Base studio
// ---------------------------------------------------------------------------

/// Crée projet + workspace dans l'organisation `org` et renvoie l'id du workspace.
async fn seed_workspace(db: &TestDb, org: Uuid, user: Uuid) -> Uuid {
    let mut tx = begin_scoped(&db.api, scope(org, user)).await.unwrap();
    let project: Uuid = sqlx::query_scalar(
        "INSERT INTO projects (organization_id, title, created_by) VALUES ($1, 'P', $2) RETURNING id",
    )
    .bind(org)
    .bind(user)
    .fetch_one(&mut *tx)
    .await
    .unwrap();
    let workspace: Uuid = sqlx::query_scalar(
        "INSERT INTO workspaces (organization_id, project_id, name, created_by) \
         VALUES ($1, $2, 'W', $3) RETURNING id",
    )
    .bind(org)
    .bind(project)
    .bind(user)
    .fetch_one(&mut *tx)
    .await
    .unwrap();
    tx.commit().await.unwrap();
    workspace
}

async fn insert_node(db: &TestDb, org: Uuid, user: Uuid, workspace: Uuid) -> Uuid {
    let mut tx = begin_scoped(&db.api, scope(org, user)).await.unwrap();
    let node: Uuid = sqlx::query_scalar(
        "INSERT INTO nodes (organization_id, workspace_id, kind, created_by) \
         VALUES ($1, $2, 'image_generator', $3) RETURNING id",
    )
    .bind(org)
    .bind(workspace)
    .bind(user)
    .fetch_one(&mut *tx)
    .await
    .unwrap();
    tx.commit().await.unwrap();
    node
}

#[tokio::test]
async fn studio_rows_are_isolated_per_organization() {
    let Some(db) = TestDb::create("studio_rls", &STUDIO_MIGRATOR).await else {
        return;
    };
    let (org_a, org_b, user) = (Uuid::now_v7(), Uuid::now_v7(), Uuid::now_v7());
    seed_workspace(&db, org_a, user).await;

    let count = |s: Scope| {
        let pool = db.api.clone();
        async move {
            let mut tx = begin_scoped(&pool, s).await.unwrap();
            sqlx::query_scalar::<_, i64>("SELECT count(*) FROM workspaces")
                .fetch_one(&mut *tx)
                .await
                .unwrap()
        }
    };
    assert_eq!(count(scope(org_a, user)).await, 1);
    assert_eq!(count(scope(org_b, user)).await, 0, "autre organisation");
    let no_org = Scope {
        organization_id: None,
        user_id: user,
    };
    assert_eq!(count(no_org).await, 0, "sans contexte : échec fermé");

    // Sans transaction scopée non plus.
    let raw: i64 = sqlx::query_scalar("SELECT count(*) FROM projects")
        .fetch_one(&db.api)
        .await
        .unwrap();
    assert_eq!(raw, 0);

    // Écrire pour une autre organisation que celle du contexte est refusé.
    let mut tx = begin_scoped(&db.api, scope(org_a, user)).await.unwrap();
    let err = sqlx::query(
        "INSERT INTO projects (organization_id, title, created_by) VALUES ($1, 'X', $2)",
    )
    .bind(org_b)
    .bind(user)
    .execute(&mut *tx)
    .await
    .unwrap_err();
    assert_eq!(sql_state(&err), "42501", "violation de politique RLS");

    db.drop().await;
}

#[tokio::test]
async fn node_cannot_be_deleted_while_its_generation_is_active() {
    let Some(db) = TestDb::create("studio_lock", &STUDIO_MIGRATOR).await else {
        return;
    };
    let (org, user) = (Uuid::now_v7(), Uuid::now_v7());
    let workspace = seed_workspace(&db, org, user).await;
    let node = insert_node(&db, org, user, workspace).await;

    let mut tx = begin_scoped(&db.api, scope(org, user)).await.unwrap();
    let generation: Uuid = sqlx::query_scalar(
        "INSERT INTO generations (organization_id, workspace_id, node_id, requested_by, kind, provider, model, status) \
         VALUES ($1, $2, $3, $4, 'image', 'kie', 'test-model', 'running') RETURNING id",
    )
    .bind(org)
    .bind(workspace)
    .bind(node)
    .bind(user)
    .fetch_one(&mut *tx)
    .await
    .unwrap();
    tx.commit().await.unwrap();

    // Suppression directe du nœud : refusée.
    let mut tx = begin_scoped(&db.api, scope(org, user)).await.unwrap();
    let err = sqlx::query("DELETE FROM nodes WHERE id = $1")
        .bind(node)
        .execute(&mut *tx)
        .await
        .unwrap_err();
    assert_eq!(sql_state(&err), "23001");
    drop(tx);

    // Suppression du workspace (cascade) : refusée aussi.
    let mut tx = begin_scoped(&db.api, scope(org, user)).await.unwrap();
    let err = sqlx::query("DELETE FROM workspaces WHERE id = $1")
        .bind(workspace)
        .execute(&mut *tx)
        .await
        .unwrap_err();
    assert_eq!(sql_state(&err), "23001");
    drop(tx);

    // Une fois la génération terminée, la suppression est permise et la
    // génération reste dans l'historique, détachée du nœud.
    let mut tx = begin_scoped(&db.api, scope(org, user)).await.unwrap();
    sqlx::query("UPDATE generations SET status = 'succeeded', completed_at = now() WHERE id = $1")
        .bind(generation)
        .execute(&mut *tx)
        .await
        .unwrap();
    sqlx::query("DELETE FROM nodes WHERE id = $1")
        .bind(node)
        .execute(&mut *tx)
        .await
        .unwrap();
    let node_id: Option<Uuid> = sqlx::query_scalar("SELECT node_id FROM generations WHERE id = $1")
        .bind(generation)
        .fetch_one(&mut *tx)
        .await
        .unwrap();
    assert_eq!(node_id, None);
    tx.commit().await.unwrap();

    db.drop().await;
}

#[tokio::test]
async fn edges_cannot_cross_workspaces_and_operations_are_append_only() {
    let Some(db) = TestDb::create("studio_graph", &STUDIO_MIGRATOR).await else {
        return;
    };
    let (org, user) = (Uuid::now_v7(), Uuid::now_v7());
    let ws1 = seed_workspace(&db, org, user).await;
    let ws2 = seed_workspace(&db, org, user).await;
    let n1 = insert_node(&db, org, user, ws1).await;
    let n2 = insert_node(&db, org, user, ws2).await;

    let mut tx = begin_scoped(&db.api, scope(org, user)).await.unwrap();
    let err = sqlx::query(
        "INSERT INTO edges (organization_id, workspace_id, source_node_id, target_node_id, created_by) \
         VALUES ($1, $2, $3, $4, $5)",
    )
    .bind(org)
    .bind(ws1)
    .bind(n1)
    .bind(n2)
    .bind(user)
    .execute(&mut *tx)
    .await
    .unwrap_err();
    assert_eq!(
        sql_state(&err),
        "23503",
        "lien vers un nœud d'un autre workspace"
    );
    drop(tx);

    let mut tx = begin_scoped(&db.api, scope(org, user)).await.unwrap();
    sqlx::query(
        "INSERT INTO workspace_operations (organization_id, workspace_id, seq, actor_user_id, operation) \
         VALUES ($1, $2, 1, $3, '{\"op\":\"add_node\"}')",
    )
    .bind(org)
    .bind(ws1)
    .bind(user)
    .execute(&mut *tx)
    .await
    .unwrap();
    let err = sqlx::query("UPDATE workspace_operations SET category = 'system'")
        .execute(&mut *tx)
        .await
        .unwrap_err();
    assert_eq!(sql_state(&err), "42501");

    db.drop().await;
}

// ---------------------------------------------------------------------------
// Base core
// ---------------------------------------------------------------------------

struct CoreFixture {
    org: Uuid,
    teacher: Uuid,
    student: Uuid,
    org_account: Uuid,
    workspace_account: Uuid,
}

/// Organisation (créée hors RLS, comme le ferait le provisioning), deux
/// utilisateurs, et deux comptes de crédits vides.
async fn seed_core(db: &TestDb) -> CoreFixture {
    let org = Uuid::now_v7();
    sqlx::query(
        "INSERT INTO organizations (id, slug, name, kind) VALUES ($1, $2, 'École test', 'school')",
    )
    .bind(org)
    .bind(format!("ecole-{}", &org.simple().to_string()[..12]))
    .execute(&db.root)
    .await
    .unwrap();

    let mut users = Vec::new();
    for role in ["teacher", "student"] {
        let user = Uuid::now_v7();
        // Provisioning au premier login : l'utilisateur crée son propre profil.
        let mut tx = begin_scoped(
            &db.api,
            Scope {
                organization_id: None,
                user_id: user,
            },
        )
        .await
        .unwrap();
        sqlx::query(
            "INSERT INTO users (id, oidc_issuer, oidc_subject, email, display_name) \
             VALUES ($1, 'https://auth.test/realms/epitaph', $2, $3, $4)",
        )
        .bind(user)
        .bind(user.to_string())
        .bind(format!("{role}@example.test"))
        .bind(role)
        .execute(&mut *tx)
        .await
        .unwrap();
        tx.commit().await.unwrap();

        let mut tx = begin_scoped(&db.api, scope(org, user)).await.unwrap();
        sqlx::query("INSERT INTO memberships (organization_id, user_id, role) VALUES ($1, $2, $3)")
            .bind(org)
            .bind(user)
            .bind(role)
            .execute(&mut *tx)
            .await
            .unwrap();
        tx.commit().await.unwrap();
        users.push(user);
    }
    let (teacher, student) = (users[0], users[1]);

    let mut tx = begin_scoped(&db.api, scope(org, teacher)).await.unwrap();
    let org_account: Uuid = sqlx::query_scalar(
        "INSERT INTO credit_accounts (organization_id, owner_type, owner_id) \
         VALUES ($1, 'organization', $1) RETURNING id",
    )
    .bind(org)
    .fetch_one(&mut *tx)
    .await
    .unwrap();
    let workspace_account: Uuid = sqlx::query_scalar(
        "INSERT INTO credit_accounts (organization_id, owner_type, owner_id) \
         VALUES ($1, 'workspace', $2) RETURNING id",
    )
    .bind(org)
    .bind(Uuid::now_v7())
    .fetch_one(&mut *tx)
    .await
    .unwrap();
    tx.commit().await.unwrap();

    CoreFixture {
        org,
        teacher,
        student,
        org_account,
        workspace_account,
    }
}

#[allow(clippy::too_many_arguments)]
async fn transact(
    db: &TestDb,
    f: &CoreFixture,
    actor: Uuid,
    kind: &str,
    from: Option<Uuid>,
    to: Option<Uuid>,
    amount: i64,
    beneficiary: Option<Uuid>,
) -> Result<(), sqlx::Error> {
    let mut tx = begin_scoped(&db.api, scope(f.org, actor)).await?;
    sqlx::query(
        "INSERT INTO credit_transactions (organization_id, kind, from_account_id, to_account_id, amount, \
           actor_user_id, beneficiary_user_id, reference_type, reference_id, idempotency_key) \
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'generation', $8, $9)",
    )
    .bind(f.org)
    .bind(kind)
    .bind(from)
    .bind(to)
    .bind(amount)
    .bind(actor)
    .bind(beneficiary)
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7().to_string())
    .execute(&mut *tx)
    .await?;
    tx.commit().await
}

async fn balance(db: &TestDb, f: &CoreFixture, account: Uuid) -> i64 {
    let mut tx = begin_scoped(&db.api, scope(f.org, f.teacher))
        .await
        .unwrap();
    sqlx::query_scalar("SELECT balance FROM credit_accounts WHERE id = $1")
        .bind(account)
        .fetch_one(&mut *tx)
        .await
        .unwrap()
}

#[tokio::test]
async fn credits_flow_with_balances_and_student_caps_enforced_by_database() {
    let Some(db) = TestDb::create("core_credits", &CORE_MIGRATOR).await else {
        return;
    };
    let f = seed_core(&db).await;
    let (org_acc, ws_acc) = (f.org_account, f.workspace_account);

    // L'organisation reçoit 100 crédits, l'intervenant en alloue 30 au workspace.
    transact(&db, &f, f.teacher, "grant", None, Some(org_acc), 100, None)
        .await
        .unwrap();
    transact(
        &db,
        &f,
        f.teacher,
        "allocate",
        Some(org_acc),
        Some(ws_acc),
        30,
        None,
    )
    .await
    .unwrap();
    assert_eq!(balance(&db, &f, org_acc).await, 70);
    assert_eq!(balance(&db, &f, ws_acc).await, 30);

    // Plafond de 10 crédits pour l'étudiant dans ce workspace partagé.
    let mut tx = begin_scoped(&db.api, scope(f.org, f.teacher))
        .await
        .unwrap();
    sqlx::query("INSERT INTO credit_spending_caps (organization_id, account_id, user_id, cap) VALUES ($1, $2, $3, 10)")
        .bind(f.org)
        .bind(ws_acc)
        .bind(f.student)
        .execute(&mut *tx)
        .await
        .unwrap();
    tx.commit().await.unwrap();

    transact(
        &db,
        &f,
        f.student,
        "spend",
        Some(ws_acc),
        None,
        8,
        Some(f.student),
    )
    .await
    .unwrap();
    let err = transact(
        &db,
        &f,
        f.student,
        "spend",
        Some(ws_acc),
        None,
        5,
        Some(f.student),
    )
    .await
    .unwrap_err();
    assert_eq!(sql_state(&err), "23514", "plafond étudiant dépassé");
    assert_eq!(
        balance(&db, &f, ws_acc).await,
        22,
        "dépense refusée sans effet"
    );

    // Remboursement d'une génération échouée : libère aussi le plafond.
    transact(
        &db,
        &f,
        f.student,
        "refund",
        None,
        Some(ws_acc),
        8,
        Some(f.student),
    )
    .await
    .unwrap();
    transact(
        &db,
        &f,
        f.student,
        "spend",
        Some(ws_acc),
        None,
        10,
        Some(f.student),
    )
    .await
    .unwrap();
    assert_eq!(balance(&db, &f, ws_acc).await, 20);

    // Solde insuffisant : refusé par la base.
    let err = transact(&db, &f, f.teacher, "spend", Some(ws_acc), None, 21, None)
        .await
        .unwrap_err();
    assert_eq!(sql_state(&err), "23514");

    // Le rôle applicatif ne peut ni modifier un solde, ni réécrire le registre,
    // ni créer un compte déjà approvisionné.
    let mut tx = begin_scoped(&db.api, scope(f.org, f.teacher))
        .await
        .unwrap();
    let err = sqlx::query("UPDATE credit_accounts SET balance = 1000000")
        .execute(&mut *tx)
        .await
        .unwrap_err();
    assert_eq!(sql_state(&err), "42501");
    drop(tx);
    let mut tx = begin_scoped(&db.api, scope(f.org, f.teacher))
        .await
        .unwrap();
    let err = sqlx::query("UPDATE credit_transactions SET amount = 1")
        .execute(&mut *tx)
        .await
        .unwrap_err();
    assert_eq!(sql_state(&err), "42501");
    drop(tx);
    let mut tx = begin_scoped(&db.api, scope(f.org, f.teacher))
        .await
        .unwrap();
    let err = sqlx::query(
        "INSERT INTO credit_accounts (organization_id, owner_type, owner_id, balance) \
         VALUES ($1, 'user', $2, 500)",
    )
    .bind(f.org)
    .bind(f.student)
    .execute(&mut *tx)
    .await
    .unwrap_err();
    assert_eq!(sql_state(&err), "42501");
    drop(tx);

    // Même superutilisateur, le registre reste en ajout seul.
    let err = sqlx::query("DELETE FROM credit_transactions")
        .execute(&db.root)
        .await
        .unwrap_err();
    assert_eq!(sql_state(&err), "42501");

    db.drop().await;
}

#[tokio::test]
async fn core_memberships_are_isolated_and_users_see_their_own_organizations() {
    let Some(db) = TestDb::create("core_rls", &CORE_MIGRATOR).await else {
        return;
    };
    let a = seed_core(&db).await;
    let b = seed_core(&db).await;

    // Dans l'organisation A, on ne voit que les membres et comptes de A.
    let mut tx = begin_scoped(&db.api, scope(a.org, a.teacher))
        .await
        .unwrap();
    let members: i64 = sqlx::query_scalar("SELECT count(*) FROM memberships")
        .fetch_one(&mut *tx)
        .await
        .unwrap();
    assert_eq!(members, 2);
    let accounts: i64 =
        sqlx::query_scalar("SELECT count(*) FROM credit_accounts WHERE organization_id = $1")
            .bind(b.org)
            .fetch_one(&mut *tx)
            .await
            .unwrap();
    assert_eq!(accounts, 0);
    let foreign_user: i64 = sqlx::query_scalar("SELECT count(*) FROM users WHERE id = $1")
        .bind(b.student)
        .fetch_one(&mut *tx)
        .await
        .unwrap();
    assert_eq!(foreign_user, 0, "profil d'une autre organisation invisible");
    drop(tx);

    // Sans organisation choisie, un utilisateur liste ses propres organisations.
    let mut tx = begin_scoped(
        &db.api,
        Scope {
            organization_id: None,
            user_id: b.student,
        },
    )
    .await
    .unwrap();
    let rows = sqlx::query("SELECT id FROM organizations")
        .fetch_all(&mut *tx)
        .await
        .unwrap();
    let ids: Vec<Uuid> = rows.iter().map(|r| r.get("id")).collect();
    assert_eq!(ids, vec![b.org]);

    // Et ne peut pas créer d'organisation.
    let err = sqlx::query(
        "INSERT INTO organizations (slug, name, kind) VALUES ('pirate', 'P', 'company')",
    )
    .execute(&mut *tx)
    .await
    .unwrap_err();
    assert_eq!(sql_state(&err), "42501");

    db.drop().await;
}
