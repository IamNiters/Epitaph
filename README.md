# EPITAPH — Plateforme créative et éducative assistée par IA

> **Create. Learn. Experiment.**
> Un espace de création. Des possibilités infinies.

EPITAPH est un environnement numérique destiné aux étudiants, enseignants, designers et créateurs. À terme, la plateforme réunira génération multimédia, édition, collaboration et apprentissage des workflows créatifs professionnels dans une application web unique.

Ce dépôt décrit et accueillera la première étape de ce projet : une landing page aboutie et un socle d’API Rust minimal. Il ne s’agit pas encore de construire la plateforme complète ni de prétendre que des intégrations IA sont disponibles.

## Sommaire

- [Vision et périmètre](#vision-et-périmètre)
- [Livrable initial](#livrable-initial)
- [Stack technique cible](#stack-technique-cible)
- [Architecture](#architecture)
- [Structure de projet proposée](#structure-de-projet-proposée)
- [Identité visuelle et expérience](#identité-visuelle-et-expérience)
- [Structure de la landing page](#structure-de-la-landing-page)
- [Interactions et accessibilité](#interactions-et-accessibilité)
- [API et backend](#api-et-backend)
- [Sécurité et configuration](#sécurité-et-configuration)
- [Principes de produit](#principes-de-produit)
- [Développement local](#développement-local)
- [Évolutions envisagées](#évolutions-envisagées)

## Vision et périmètre

EPITAPH vise à devenir un système créatif accessible depuis un navigateur, qui rassemble des capacités comparables à celles d’outils de génération, de montage et d’édition visuelle, ainsi que des espaces de travail collaboratifs.

Les quatre environnements fonctionnels prévus sont :

- **Image Studio** — générer, transformer, améliorer et agrandir des images avec différents modèles.
- **Motion Studio** — créer des vidéos, animer des images fixes et expérimenter avec les mouvements de caméra.
- **Creative Editor** — éditer des créations dans un outil web évolutif : calques, masques, compositing, transformations et retouche.
- **Learning Hub** — suivre des cours, tutoriels, défis créatifs et devoirs, et consulter des ressources pédagogiques.

La première livraison porte sur la présentation crédible de cet écosystème. Les environnements ci-dessus seront montrés comme des aperçus de produit clairement identifiés ; ils ne doivent pas simuler des fonctions backend qui n’existent pas.

## Livrable initial

Le premier incrément doit fournir :

1. Une landing page React responsive, soignée et accessible.
2. Des composants réutilisables et des aperçus d’interfaces produit cohérents.
3. Une navigation vers des routes existantes ou vers des états de prévisualisation explicitement signalés.
4. Un scaffold d’API Rust/Axum et, au minimum, une route de santé.
5. Des exemples de configuration d’environnement et des instructions adaptées à l’implémentation réellement présente dans le dépôt.

L’authentification, les générations IA, la facturation, la collaboration et les espaces de cours complets ne font pas partie de ce premier incrément.

## Stack technique cible

### Frontend

- **React** et **TypeScript** pour l’interface.
- **Vite** pour le serveur de développement et le build frontend.
- **Tailwind CSS** pour les styles et les tokens d’interface.
- **Motion for React** pour les animations d’interface.
- **Lucide React** pour les icônes.
- **React Router** pour les routes de l’application et les aperçus.
- **Three.js / React Three Fiber** seulement si une scène 3D apporte une valeur visuelle claire.

### Backend cible

- **Rust** avec **Axum** pour l’API REST.
- **PostgreSQL** pour les données persistantes.
- **Redis** pour le cache et la coordination de traitements asynchrones.
- Stockage objet compatible **S3** pour les médias générés ou importés.
- Orchestration des API d’IA côté serveur, au moyen d’adaptateurs de fournisseurs.

PostgreSQL, Redis, S3 et les fournisseurs d’IA appartiennent à l’architecture cible ; ils ne sont pas requis pour afficher la landing page. Ils ne doivent être déclarés comme intégrés que lorsqu’ils sont effectivement configurés et utilisés.

## Architecture

Le frontend et le backend sont deux applications distinctes. Le frontend consomme l’API via HTTP, sans accès direct aux bases de données, au stockage objet ou aux fournisseurs d’IA.

```text
Navigateur
  └── React / TypeScript (landing page, puis application)
        └── API REST HTTPS
              └── Rust / Axum
                    ├── Services métier
                    ├── PostgreSQL (données persistantes)
                    ├── Redis (cache et coordination des jobs)
                    ├── Stockage S3 compatible (médias)
                    └── Adaptateurs IA côté serveur
```

Principes de conception :

- Frontend et backend strictement séparés.
- API-first, avec des contrats explicites entre client et serveur.
- Composants UI et modules backend organisés par responsabilité.
- Configuration par environnement et déploiement compatible Docker.
- Architecture extensible vers des comptes éducatifs multi-organisations.
- Les clés tierces ne sont jamais envoyées au navigateur.

## Structure de projet proposée

La structure ci-dessous est une cible d’organisation. Existent aujourd’hui : l’API (`apps/api`, avec ses migrations), le workspace Cargo racine, `compose.yaml`, `deploy/postgres`, `.env.example` et la CI de l’API ; le frontend n’est pas encore présent.

```text
epitaph/
├── apps/
│   ├── web/                       # React, TypeScript, Vite
│   │   └── src/
│   │       ├── app/                # Router et composition de l’application
│   │       ├── components/         # Composants partagés
│   │       ├── features/           # Sections et fonctionnalités par domaine
│   │       ├── pages/              # Landing et états de prévisualisation
│   │       ├── styles/             # Tokens, styles globaux
│   │       └── assets/             # Médias et ressources frontend
│   └── api/                        # Rust / Axum
│       └── src/
│           ├── routes/             # Définition des routes HTTP
│           ├── modules/            # Domaines métier
│           ├── services/           # Cas d’usage et orchestration
│           ├── adapters/           # PostgreSQL, Redis, S3, fournisseurs IA
│           └── main.rs
├── docs/                           # Décisions et documentation technique
├── .env.example                    # Noms et valeurs locales non sensibles
├── compose.yaml                    # Services locaux si nécessaire
└── README.md
```

Les adaptateurs vers les services externes doivent rester isolés des routes HTTP et des règles métier. Cela permet d’ajouter ou remplacer un fournisseur sans coupler l’interface à son API.

## Identité visuelle et expérience

EPITAPH associe logiciel créatif haut de gamme, technologie futuriste, minimalisme éditorial suisse, narration cinématique et interfaces professionnelles.

### Palette

| Rôle | Valeur |
|---|---|
| Fond principal | `#09090B` |
| Fond secondaire | `#111115` |
| Surface élevée | `#1A1A20` |
| Texte principal | `#F5F5F7` |
| Texte secondaire | `#9A9AA3` |
| Accent | `#906BFF` |
| Bordure discrète | `rgba(255, 255, 255, 0.08)` |

### Typographie

- **Space Grotesk** pour les titres.
- **Inter** pour l’interface et le texte courant.
- Titres expressifs, hiérarchie nette et espaces généreux.

Éviter les codes visuels génériques associés aux produits IA, les dégradés excessifs, la surcharge néon et les gabarits startup conventionnels. L’ensemble doit évoquer un produit logiciel mature.

## Structure de la landing page

### 1. Navigation

Barre flottante ou légèrement translucide, compacte et élégante. Le wordmark EPITAPH apparaît à gauche. La navigation centrale comprend **Platform**, **Create**, **Learn**, **Explore**, **For Education** et **Pricing**. À droite : **Sign In** et **Get Started**.

Les liens doivent mener à une route disponible ou à un aperçu clairement indiqué.

### 2. Hero cinématique

Section sombre pleine largeur avec le titre :

> Your imagination. Unrestricted.

Texte d’accompagnement : « One creative workspace to generate, edit, experiment and learn with the world's most powerful AI models. »

Actions : **Start Creating** et **Explore the Platform**. La scène présente des maquettes animées d’interfaces et des médias créatifs qui illustrent l’image, la vidéo et l’édition visuelle. Les animations restent fluides, limitées et au service du contenu.

### 3. One platform. Endless possibilities.

Grille bento asymétrique présentant Image Studio, Motion Studio, Creative Editor et Learning Hub. Chaque carte comprend un aperçu d’interface, une description courte, une personnalité visuelle distincte et une animation de survol discrète.

### 4. Multiple models. One interface.

Présenter l’approche indépendante des modèles et une sélection visuelle de catégories de modèles (image, vidéo, amélioration). KIE API et d’autres fournisseurs sont des intégrations possibles, pas des services à déclarer actifs par défaut. Le titre est **The right model for every idea.**

### 5. The Creative Workspace

Aperçu large d’une application de création dans le navigateur. Il peut montrer une barre latérale de projets, une bibliothèque de médias, un canevas, un sélecteur de modèle, un panneau de prompt, des réglages, un historique, des contrôles d’aperçu, des calques et une capacité de timeline future. Le titre est **From inspiration to creation. Without leaving your workspace.** Une transition au défilement révèle progressivement l’interface.

### 6. Built for learning

Présenter les étudiants, enseignants, établissements et professionnels créatifs. La maquette de tableau de bord peut illustrer des espaces éducatifs, projets de classe, devoirs gérés par les enseignants, ressources partagées, suivi de progression, collaboration et usage responsable de l’IA.

Titre : **Creative intelligence meets education.**

Texte : « Empower students to experiment, understand and master AI-assisted creative workflows through hands-on learning. »

### 7. A complete creative workflow

Visualiser le parcours en cinq étapes : **Imagine** (décrire l’idée), **Generate** (choisir un modèle), **Refine** (éditer et améliorer), **Organize** (classer les médias et projets), **Share** (présenter le travail).

### 8. Made for every creative discipline

Galerie éditoriale avec des aperçus pour l’architecture et le design d’intérieur, le design graphique, l’art numérique, l’animation et le cinéma, le jeu vidéo, la publicité et la communication, et le design produit.

### 9. Flexible access

Trois offres conceptuelles, sans prix inventé ni promesse de générations illimitées :

- **Student** — espace créatif individuel.
- **Creator** — usage étendu et outils avancés.
- **Education** — espaces institutionnels, gestion de classes et administration centralisée.

Les tarifs restent des placeholders configurables jusqu’à la définition du modèle commercial.

### 10. Final CTA

Titre : **Everything starts with an idea.**

Texte : « Create your next project with EPITAPH. »

Actions : **Enter Epitaph** et **Discover the Platform**.

### 11. Footer

Pied de page minimal avec le wordmark et des liens vers Product, Resources, Education, Company, Legal, Privacy et Contact.

## Interactions et accessibilité

Animations prévues : révélations progressives de sections, transitions liées au défilement, parallaxe subtile, boutons à réponse magnétique légère si cela reste utilisable, aperçus d’interfaces animés et transitions au survol des cartes.

Exigences d’implémentation :

- Respecter `prefers-reduced-motion` et fournir une expérience lisible sans animation.
- Privilégier les transformations performantes et limiter le travail continu en arrière-plan.
- Maintenir une navigation clavier visible et logique.
- Utiliser des éléments HTML sémantiques et des contrastes lisibles.
- Donner un nom accessible aux contrôles interactifs et un texte alternatif pertinent aux images.
- Garder une mise en page responsive, avec une expérience de création pensée d’abord pour ordinateur.
- Charger les médias et scènes visuelles de façon à préserver le temps de chargement.

## API et backend

Le backend initial se limite au socle nécessaire à la livraison : configuration par variables d’environnement, journaux structurés (`tracing`), CORS limité aux origines déclarées, identifiant de requête `x-request-id`, erreurs JSON uniformes et arrêt propre sur Ctrl+C ou SIGTERM.

| Route | Réponse |
|---|---|
| `GET /health` | `200` — `{"status":"ok","version":"0.1.0","environment":"development"}` |
| `GET /ready` | `200` — `{"status":"ready"}` si toutes les bases répondent, `503` sinon |
| Toute autre route | `404` — `{"error":{"code":"not_found","message":"Ressource introuvable."}}` |

`/health` indique seulement que le processus répond. `/ready` vérifie en plus PostgreSQL, sans jamais renvoyer de détail interne au client.

### Données : une base par application

| Base | Contenu | Migrations |
|---|---|---|
| `epitaph_core` | utilisateurs (liés à Keycloak), organisations, appartenances, comptes et registre de crédits | `apps/api/migrations/core` |
| `epitaph_studio` | projets, workspaces, membres, nœuds, liens, textes co-écrits, journal d’opérations, médias, générations, commentaires | `apps/api/migrations/studio` |

Les bases ne se référencent pas entre elles par clé étrangère : un identifiant venant d’une autre base est stocké tel quel et sa cohérence est assurée par les services. Une base `learning` (classes, cours, rendus) suivra.

Règles de sécurité appliquées par PostgreSQL lui-même, testées en CI :

- **Deux rôles.** `epitaph_owner` possède les tables et ne sert qu’aux migrations ; `epitaph_api` est le rôle de l’API, sans `SUPERUSER` ni `BYPASSRLS`.
- **Isolation par organisation (RLS).** Chaque table porte `organization_id`, avec une Row Level Security activée et forcée. L’API ouvre ses transactions avec `begin_scoped`, qui pose `app.organization_id` et `app.user_id` ; sans ce contexte, aucune ligne n’est visible.
- **Crédits.** Un solde ne change que par l’ajout d’une transaction au registre, qui est en ajout seul. La base refuse un solde négatif ou un dépassement du plafond d’un étudiant, dans la même transaction que la dépense.
- **Facturation.** Chaque workspace a un mode `shared` (le workspace paie) ou `personal` (l’étudiant qui génère paie), choisi par l’intervenant.
- **Nœuds.** Un nœud dont une génération est en cours ne peut pas être supprimé, ni directement ni par la suppression de son workspace.

Les domaines à prévoir dans l’architecture, sans les construire dans le livrable initial, sont :

- authentification, autorisation et profils utilisateurs ;
- organisations, établissements, espaces éducatifs, cours et inscriptions ;
- projets créatifs et médias ;
- adaptateurs de fournisseurs IA et jobs de génération asynchrones ;
- suivi des crédits, de l’utilisation et des abonnements ;
- tableaux de bord administratifs.

Les traitements longs devront être confiés à des jobs asynchrones lorsque cette partie sera développée. L’API devra appliquer les règles d’accès côté serveur et ne jamais faire confiance aux contrôles d’accès du client seul.

## Sécurité et configuration

- Stocker les secrets dans l’environnement serveur ou dans un gestionnaire de secrets en production.
- Fournir un `.env.example` avec des noms de variables et des valeurs factices uniquement.
- Ne jamais inclure de clé fournisseur dans le bundle frontend, le dépôt ou les journaux.
- Vérifier côté serveur les entrées, les droits d’accès et les limites d’usage.
- Configurer CORS, les origines autorisées et les paramètres de connexion selon l’environnement.
- Ne pas activer de connexion à Redis ou S3 tant que ces services ne sont pas configurés.
- Ne jamais donner à l’API les identifiants du rôle propriétaire ni d’un superutilisateur.

Les variables reconnues sont décrites dans `.env.example`. Ne pas y renseigner de vraies valeurs sensibles.

## Principes de produit

- Développer une landing page d’abord, pas la plateforme entière.
- Ne pas simuler une génération IA fonctionnelle.
- Identifier explicitement les aperçus et fonctions encore indisponibles.
- Ne pas afficher de statistiques, témoignages ou intégrations non vérifiés.
- Faire aboutir chaque action à une route ou à un état de démonstration compréhensible.
- Garder le site rapide, responsive, accessible et indexable avec les métadonnées SEO appropriées.
- Limiter les dépendances aux besoins réels de l’interface.

## Développement local

### API (Rust / Axum)

Prérequis : toolchain Rust **stable** (édition 2024, testé avec Rust 1.97), installée via [rustup](https://rustup.rs).

PostgreSQL 18 est requis (`uuidv7()`). Avec Docker :

```bash
cp .env.example .env
docker compose up -d postgres               # crée les rôles et les bases au premier démarrage
cargo run -p epitaph-api -- migrate         # applique les migrations (rôle epitaph_owner)
cargo run -p epitaph-api                    # écoute sur http://127.0.0.1:3000
curl http://127.0.0.1:3000/ready
```

Sans Docker, sur un PostgreSQL 18 existant (et en production sur le serveur), créer les rôles et les bases une fois en superutilisateur :

```bash
psql -v ON_ERROR_STOP=1 -v owner_password='…' -v api_password='…' -f deploy/postgres/bootstrap.sql
```

Vérifications, identiques à la CI (`.github/workflows/api.yml`) :

```bash
cargo fmt --all --check
cargo clippy --all-targets -- -D warnings
TEST_DATABASE_URL=postgres://postgres:postgres-dev@127.0.0.1:5432/postgres cargo test
cargo build --release
```

Les tests PostgreSQL créent puis suppriment leurs propres bases `epitaph_test_*`. Sans `TEST_DATABASE_URL`, ils sont ignorés en local ; en CI, ils échouent.

### Frontend

Pas encore présent dans le dépôt. Documenter ici l’installation et le serveur Vite lorsqu’il sera ajouté.

Ne pas copier des commandes supposées fonctionner avant leur ajout au dépôt.

## Évolutions envisagées

1. Landing page et route de santé API.
2. Authentification et profils.
3. Projets et gestion des médias.
4. Adaptateurs IA et génération asynchrone avec suivi de l’usage.
5. Outils de création et édition dans le navigateur.
6. Espaces d’apprentissage, classes et administration éducative.
7. Collaboration et déploiement multi-tenant.

Chaque évolution doit préserver la séparation des responsabilités, la sécurité des comptes éducatifs et la transparence sur les fonctionnalités réellement disponibles.
