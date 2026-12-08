# EPITAPH — Plateforme créative et éducative assistée par IA

> **Create. Learn. Experiment.**
> Un espace de création. Des possibilités infinies.

EPITAPH est un environnement numérique destiné aux étudiants, enseignants, designers et créateurs. À terme, la plateforme réunira génération multimédia, édition, collaboration et apprentissage des workflows créatifs professionnels dans une application web unique.

Ce dépôt contient la landing page, des premiers studios utilisables dans le navigateur (GraphLabs, Layer) et une API Rust/Axum qui gère comptes, projets, médias, documents, espaces éducatifs et génération IA. La plateforme complète n’est pas terminée : ce qui fonctionne réellement et ce qui reste à faire sont détaillés dans [État d’avancement](#état-davancement) et [Reste à faire](#reste-à-faire). Aucune génération IA n’est simulée : elle ne fonctionne que si une clé de fournisseur est configurée côté serveur.

## Sommaire

- [Vision et périmètre](#vision-et-périmètre)
- [Livrable initial](#livrable-initial)
- [Stack technique cible](#stack-technique-cible)
- [Architecture](#architecture)
- [Structure du dépôt](#structure-du-dépôt)
- [Identité visuelle et expérience](#identité-visuelle-et-expérience)
- [Structure de la landing page](#structure-de-la-landing-page)
- [Interactions et accessibilité](#interactions-et-accessibilité)
- [API et backend](#api-et-backend)
- [Sécurité et configuration](#sécurité-et-configuration)
- [Principes de produit](#principes-de-produit)
- [Développement local](#développement-local)
- [État d’avancement](#état-davancement)
- [Reste à faire](#reste-à-faire)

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

## Structure du dépôt

```text
epitaph/
├── apps/
│   ├── web/                         # React 19, TypeScript, Vite, Tailwind
│   │   ├── public/graphlab/         # Médias de démonstration
│   │   └── src/
│   │       ├── api/                 # Clients HTTP de l’API (session par cookie)
│   │       ├── components/          # Modales, sections de la landing
│   │       ├── context/             # Session utilisateur
│   │       ├── pages/               # Landing, espace, studios, aperçus d’applications
│   │       │   ├── graphlabs/       # Studio de workflows IA (nœuds)
│   │       │   └── layer-studio/    # Éditeur d’images à calques (type Photopea)
│   │       └── styles/              # Tokens et styles
│   └── api/                         # Rust / Axum
│       ├── migrations/              # Schéma PostgreSQL (sqlx)
│       ├── src/
│       │   ├── routes/              # Handlers HTTP
│       │   ├── modules/             # Accès aux données par domaine
│       │   ├── adapters/            # Stockage local/S3, fournisseur IA (KIE), e-mail
│       │   ├── auth/                # Sessions, mots de passe, CSRF
│       │   └── worker.rs            # Suivi des générations
│       ├── tests/                   # Tests d’intégration
│       └── .env.example
├── compose.yaml                     # PostgreSQL + stockage S3 local (SeaweedFS)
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

L’API (`apps/api`) est documentée route par route dans [apps/api/README.md](apps/api/README.md). En résumé :

- **Comptes** : inscription, connexion, sessions par cookie `httpOnly`, protection CSRF, déconnexion (session ou toutes), changement et réinitialisation du mot de passe, limitation de débit par IP.
- **Projets et médias** : projets par utilisateur, import d’images et de vidéos, stockage local ou compatible S3.
- **Génération IA** : catalogue de modèles, création de jobs via l’adaptateur KIE, suivi en tâche de fond et copie des résultats dans les médias du projet. Sans clé KIE (personnelle, de classe ou d’établissement), la génération répond `503` (rien n’est simulé).
- **Workflows GraphLabs** et **documents Layer** : enregistrés par projet.
- **Clés API KIE par personne, classe ou établissement** : chacun génère avec ses propres crédits ; les intervenant·es et administrateurs fixent des budgets mensuels par classe et par élève (« Mon espace › Clés API et budgets »).
- **GraphLabs** : assistant de prompt et score des Battle Prompts par un modèle de langage (Claude, `ANTHROPIC_API_KEY`), galeries de classe privées par défaut.
- **Espaces éducatifs** : organisations, classes avec code d’accès, devoirs, rendus et corrections ; un enseignant lit (sans modifier) les projets rendus dans sa classe.
- **Liste d’attente** publique pour les appels à l’action de la landing.

Les règles d’accès sont toutes appliquées côté serveur ; une ressource d’un autre utilisateur renvoie `404`.

## Sécurité et configuration

- Stocker les secrets dans l’environnement serveur ou dans un gestionnaire de secrets en production.
- Fournir un `.env.example` avec des noms de variables et des valeurs factices uniquement.
- Ne jamais inclure de clé fournisseur dans le bundle frontend, le dépôt ou les journaux.
- Vérifier côté serveur les entrées, les droits d’accès et les limites d’usage.
- Configurer CORS, les origines autorisées et les paramètres de connexion selon l’environnement.
- Ne pas activer de connexion à PostgreSQL, Redis ou S3 tant que ces services ne sont pas configurés.

Les variables réellement utilisées sont listées, avec des valeurs locales non sensibles, dans [apps/api/.env.example](apps/api/.env.example) : base de données, cookies de session, CORS, stockage local ou S3, clé KIE, limitation de débit. Le fichier `.env` est ignoré par git ; ne jamais y committer de vraie clé.

## Principes de produit

- Développer une landing page d’abord, pas la plateforme entière.
- Ne pas simuler une génération IA fonctionnelle.
- Identifier explicitement les aperçus et fonctions encore indisponibles.
- Ne pas afficher de statistiques, témoignages ou intégrations non vérifiés.
- Faire aboutir chaque action à une route ou à un état de démonstration compréhensible.
- Garder le site rapide, responsive, accessible et indexable avec les métadonnées SEO appropriées.
- Limiter les dépendances aux besoins réels de l’interface.

## Développement local

Prérequis : Node.js 22 et npm, Rust ≥ 1.80, Docker.

```powershell
# 1. Services : PostgreSQL + stockage S3 local
docker compose up -d --wait

# 2. API (http://127.0.0.1:3000, migrations appliquées au démarrage)
cd apps/api
copy .env.example .env
cargo run

# 3. Front (http://127.0.0.1:5173, proxy /api vers l’API)
cd apps/web
npm ci
npm run dev
```

Vérifications : `cargo test` et `cargo clippy --all-targets` dans `apps/api` (les tests d’intégration utilisent la base PostgreSQL locale) ; `npm run build` dans `apps/web`.

Pages principales :

| Route | Contenu |
|---|---|
| `/` | Landing page |
| `/espace` | Mon espace : point d’arrivée après inscription ou connexion, accès à tous les studios avec un seul compte |
| `/apps/graphlabs`, `/apps/graphlabs/studio` | Présentation et studio GraphLabs (workflows de nœuds, génération IA) |
| `/apps/layer`, `/apps/layer/studio` | Présentation et éditeur d’images à calques |
| `/apps/aula`, `/apps/aula/espace` | Présentation et espace éducatif Aula (classes, devoirs, rendus) |
| `/apps/forma`, `/apps/motion`, `/apps/campaign`, `/apps/orbit`, `/apps/collective` | Pages d’aperçu (applications pas encore construites) |
| `/reset-password` | Réinitialisation du mot de passe (lien reçu par e-mail) |

## Déploiement

Le dossier [`deploy/`](deploy/) contient la pile de production pour un serveur unique (Docker) : PostgreSQL, stockage S3 (SeaweedFS), l’API et Caddy, qui sert le front, relaie `/api` et obtient automatiquement le certificat HTTPS.

Sur le serveur (une fois) : installer Docker (`docker.io`, `docker-compose-v2`, `docker-buildx`), créer `/opt/epitaph` appartenant à l’utilisateur de déploiement, faire pointer le domaine vers son IP, puis créer `/opt/epitaph/.env` à partir de [`deploy/.env.example`](deploy/.env.example) avec des secrets générés par `openssl rand -hex 32`.

Pour activer « Mot de passe oublié ? » en production, vérifier le domaine d’envoi dans Resend, puis renseigner `RESEND_API_KEY` et `PASSWORD_RESET_FROM` dans `/opt/epitaph/.env`. Utiliser un expéditeur du domaine vérifié, par exemple `Epitaph <no-reply@epitaph.fr>`. Le prochain déploiement prend en compte ces variables.

Depuis un poste de développement (Git Bash), chaque mise en production :

```bash
deploy/deploy.sh utilisateur@serveur ~/.ssh/ma_cle
```

Si la clé est protégée par une passphrase, `ssh` la demande au lancement.

Le script envoie le code commité (`git archive`), reconstruit les images et redémarre les services ; la base, les médias et les certificats sont conservés dans des volumes Docker.

**Déploiement automatique.** Le workflow GitHub Actions [`.github/workflows/ci-deploy.yml`](.github/workflows/ci-deploy.yml) vérifie chaque pull request et chaque push (`cargo fmt`, `cargo clippy`, `cargo test` avec PostgreSQL, `npm run build`). Un push sur `main`, donc aussi le merge d’une PR, est ensuite déployé avec `deploy/deploy.sh`, puis `https://epitaph.fr/health` est vérifié. Secrets du dépôt requis : `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY` (clé privée **sans passphrase**, dédiée au déploiement, dont la clé publique est dans `~/.ssh/authorized_keys` de cet utilisateur sur le serveur ; la clé personnelle protégée par passphrase ne convient pas à la CI) et `DEPLOY_KNOWN_HOSTS` (sortie de `ssh-keyscan -t ed25519 <hôte>`).

**Sauvegardes.** Le timer systemd `epitaph-backup` (fichiers dans `deploy/`) lance chaque nuit vers 3 h 30 [`deploy/backup.sh`](deploy/backup.sh) : un dump PostgreSQL par jour dans `/opt/epitaph/backups/db` (14 jours conservés) et une copie incrémentale des médias dans `/opt/epitaph/backups/media`. Commandes utiles sur le serveur :

```bash
sudo systemctl start epitaph-backup        # sauvegarde immédiate
journalctl -u epitaph-backup -n 20         # résultat des dernières sauvegardes
sudo /opt/epitaph/src/deploy/restore-db.sh /opt/epitaph/backups/db/epitaph_<date>.dump
```

Ces sauvegardes restent sur le même serveur : il faut encore les copier ailleurs (voir Reste à faire).

## État d’avancement

- Landing page complète avec thème clair/sombre et pages d’aperçu des applications.
- Comptes (session par cookie), mot de passe oublié, liste d’attente.
- **GraphLabs** : canevas de nœuds (texte, génération d’image, génération vidéo, agrandissement, sorties), câbles typés, sauvegarde automatique des workflows, bibliothèque de médias du projet. La génération réelle demande une clé KIE.
- **Layer** : éditeur d’images à calques inspiré de Photopea et de [photocraft](https://github.com/storytold/photocraft) (idées d’architecture uniquement, aucun code repris) : pinceau, crayon, gomme, pot de peinture, dégradé, pipette, sélections (rectangle, ellipse, lasso, baguette magique), transformation libre, recadrage, 16 modes de fusion, masques, calques de réglage, texte et formes, historique, palette de commandes, enregistrement dans les projets.
- **Aula** : espace éducatif (`/apps/aula/espace`) — établissements et membres, classes avec code d’accès, devoirs avec échéance, rendus de projets par les élèves, consultation en lecture seule et correction (note, commentaire) par les enseignant·es.
- **API** : comptes, projets, médias, génération IA, workflows, documents, espaces éducatifs ; 21 tests automatisés.

## Reste à faire

**Avant une première mise en ligne**

- Permettre d’attribuer le rôle administrateur : la page `/admin` et le lien vers le système de design existent, mais aucun compte ne peut devenir administrateur.
- Copie des sauvegardes hors du serveur (Backup Storage OVH ou autre stockage), supervision et alertes.
- Limitation de débit partagée (Redis) si l’API tourne sur plusieurs instances.
- Tests du front : aucun test automatisé dans `apps/web` pour l’instant, et les studios n’ont pas encore été vérifiés à la main dans les navigateurs courants.

**Génération IA**

- Vérifier l’adaptateur KIE avec une vraie clé : il a été écrit d’après la documentation publique et jamais testé contre le service réel (le format attendu par Flux Kontext est ambigu dans la doc).
- Aligner la landing sur les modèles réellement proposés : elle cite Nano Banana 2, Kling 3.0, Seedream ou Seedance, que l’API ne propose pas.
- Image de référence en entrée des générateurs : montrée sur la landing, pas encore prise en charge par l’API.
- Historique détaillé de la consommation (aujourd’hui : dépense du mois par clé et par membre) et alertes quand un budget approche de sa limite.

**Studios**

- GraphLabs : liens depuis la section GraphLabs de la landing vers `/apps/graphlabs`, suppression de workflows, nœud d’image importée.
- Layer : groupes de calques, styles de calque (ombre, contour…), filtres (flou, netteté, bruit), import/export PSD, édition du texte directement sur le canevas ; la page `/apps/layer` doit renvoyer vers `/apps/layer/studio`.
- Forma, Motion, Campaign, Orbit, Aula, Collective : applications à construire (seules les pages d’aperçu existent).

**Éducation**

- Aula (`/apps/aula/espace`) couvre établissements, classes, codes d’accès, devoirs, rendus et corrections. Restent : groupes, parcours pédagogiques, grilles d’évaluation, notifications (e-mail) et vérification manuelle dans les navigateurs.

**Landing**

- `apps/web/public/graphlab/demo-video-1.mp4` n’est pas une vidéo mais une page HTML (téléchargement raté) : la vidéo de démonstration ne peut pas se lire. Remplacer le fichier.
- Corrections relevées lors de la revue : bas du « g » coupé dans le titre, pas de menu sous 1 280 px de large, maquette du hero illisible sur mobile, ancres `#app-*` et `#epitaph-studios` sans cible, images chargées depuis Unsplash.

Chaque évolution doit préserver la séparation des responsabilités, la sécurité des comptes éducatifs et la transparence sur les fonctionnalités réellement disponibles.
