# EPITAPH API

API REST Rust / Axum : comptes (sessions par cookie httpOnly), projets et médias, génération IA via KIE, espaces éducatifs (organisations, classes, devoirs, rendus). PostgreSQL pour les données ; stockage des médias sur disque local ou S3.

## Démarrage local

Prérequis : Rust ≥ 1.80, Docker.

```bash
# depuis la racine du dépôt : PostgreSQL + stockage S3 (SeaweedFS) + création du bucket
docker compose up -d --wait

cd apps/api
cp .env.example .env        # valeurs locales, aucune vraie clé
cargo run                   # migrations appliquées automatiquement au démarrage
```

L'API écoute sur `http://127.0.0.1:3000` ; `curl http://127.0.0.1:3000/health` indique l'état de la base, du stockage et du fournisseur IA.

- **Stockage** : `STORAGE_BACKEND=local` (défaut, fichiers dans `./data/uploads`) ou `s3` (les variables `S3_*` de `.env.example` pointent déjà vers le service S3 local).
- **Génération IA** : renseigner `SECRETS_KEY` (`openssl rand -base64 32`), puis ajouter une clé KIE (https://kie.ai/api-key) dans l'application : « Mon espace › Clés API et budgets ». Sans clé, la génération répond `503` — rien n'est simulé.
- **E-mails** : renseigner `RESEND_API_KEY` et `PASSWORD_RESET_FROM` pour activer l’envoi via Resend. Sans ces variables, l’API écrit le lien de réinitialisation dans ses logs en développement.

Réinitialiser les données locales : `docker compose down -v`.

## Tests

```bash
cargo test                       # tests unitaires + intégration
cargo clippy --all-targets
```

Les tests d'intégration (`tests/api.rs`) jouent les parcours complets sur le vrai routeur et une vraie base : chaque test crée sa propre base temporaire, à partir de `DATABASE_URL` (lu dans `.env`). PostgreSQL doit donc tourner. Ils utilisent un fournisseur IA factice ; aucun appel n'est fait à KIE.

## Configuration (`.env`)

| Variable | Défaut | Rôle |
|---|---|---|
| `APP_ENV` | `development` | `development` ou `production` |
| `API_HOST` / `API_PORT` | `127.0.0.1` / `3000` | Adresse d'écoute |
| `DATABASE_URL` | — (requis) | Connexion PostgreSQL |
| `PUBLIC_APP_URL` | `http://127.0.0.1:5173` | URL du front, pour les liens envoyés aux utilisateurs |
| `RESEND_API_KEY`, `PASSWORD_RESET_FROM` | vides | Clé d’envoi Resend et expéditeur sur un domaine vérifié, par exemple `Epitaph <no-reply@epitaph.fr>` |
| `SESSION_TTL_HOURS` | `336` (14 j) | Durée d'une session |
| `COOKIE_SECURE` | `true` en production | Ajoute `Secure` au cookie (HTTPS obligatoire) |
| `CORS_ALLOWED_ORIGINS` | `http://127.0.0.1:5173,http://localhost:5173` | Origines du front autorisées (CORS + écritures avec cookie) |
| `AUTH_RATE_LIMIT_PER_MINUTE` | `10` | Requêtes/min/IP sur login, inscription, mots de passe, liste d'attente, code de classe |
| `STORAGE_BACKEND` | `local` | `local` ou `s3` |
| `STORAGE_DIR` | `./data/uploads` | Dossier des médias (`local`) |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | — | Stockage `s3` (AWS S3, R2, SeaweedFS…) |
| `MAX_UPLOAD_MB` | `50` | Taille max d'un fichier importé |
| `SECRETS_KEY` | vide | Clé AES-256 (base64, `openssl rand -base64 32`) qui chiffre les clés KIE enregistrées ; sans elle, ni clé ni génération |
| `KIE_API_BASE_URL` | `https://api.kie.ai` | |
| `GENERATION_POLL_SECONDS` | `5` | Intervalle de suivi des générations |
| `ANTHROPIC_API_KEY` | vide | Active l’assistant de prompt et le score des Battle Prompts (Claude) |
| `LLM_MODEL` | `claude-opus-5-5` | Modèle de langage utilisé |
| `LLM_RATE_LIMIT_PER_MINUTE` | `20` | Requêtes/min/IP vers le modèle de langage |
| `RUST_LOG` | `epitaph_api=debug,tower_http=info,info` | Niveau de logs |

## Conventions

- Préfixe `/api/v1` (sauf `/health`). JSON en **camelCase**, dates ISO 8601 UTC, identifiants UUID.
- **Authentification par cookie** `epitaph_session` (`HttpOnly`, `SameSite=Lax`), posé par register/login. Le front n'a jamais accès au jeton : il suffit d'envoyer les requêtes avec `credentials: "include"` (ou via le proxy Vite, voir plus bas). Les balises `<img src>` / `<video src>` vers `/media/{id}/content` fonctionnent directement.
- **Protection CSRF** : toute écriture (POST/PUT/PATCH/DELETE) venant d'une page dont l'origine n'est pas dans `CORS_ALLOWED_ORIGINS` est refusée (`403`).
- Erreurs, toujours au même format :

```json
{ "error": { "code": "validation_error", "message": "email is not valid" } }
```

| HTTP | `code` |
|---|---|
| 401 | `unauthorized`, `invalid_credentials` |
| 403 | `forbidden` (membre sans le bon rôle, origine refusée) |
| 404 | `not_found` (aussi pour une ressource à laquelle on n'a pas accès, ou un id mal formé) |
| 409 | `conflict` |
| 413 | `payload_too_large` |
| 415 | `unsupported_media_type` |
| 422 | `validation_error` |
| 429 | `rate_limited` (en-tête `Retry-After`) |
| 502 | `provider_error`, `provider_insufficient_credits` (fournisseur IA) |
| 503 | `service_unavailable` |
| 500 | `internal_error` (détail uniquement dans les logs serveur) |

## Endpoints

🔒 = session requise. ⏱ = limité en débit.

### Santé

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/health` | `200 { status, version, environment, checks: { database, storage: { backend, status }, aiProvider } }` — `503` si une dépendance est en panne |

### Compte

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| POST ⏱ | `/auth/register` | `{ email, password, displayName, role? }` | `201 { user, expiresAt }` + cookie |
| POST ⏱ | `/auth/login` | `{ email, password }` | `200 { user, expiresAt }` + cookie |
| POST | `/auth/logout` | — | `204`, efface le cookie |
| POST 🔒 | `/auth/logout-all` | — | `204`, ferme toutes les sessions |
| GET 🔒 | `/auth/me` | — | `200 User` |
| PATCH 🔒 | `/auth/me` | `{ displayName?, role? }` | `200 User` |
| POST 🔒⏱ | `/auth/password/change` | `{ currentPassword, newPassword }` | `204`, ferme les autres sessions |
| POST ⏱ | `/auth/password/forgot` | `{ email }` | `202 { status: "accepted" }` quelle que soit l’existence du compte. `503` en production si l’envoi est désactivé. |
| POST ⏱ | `/auth/password/reset` | `{ token, newPassword }` | `204`, ferme toutes les sessions |

- `password` : 8 à 128 caractères. `displayName` : 1 à 80. `role` : `student` \| `teacher` \| `creator` (défaut `creator`), information de profil uniquement.
- `User` = `{ id, email, displayName, role, createdAt, updatedAt }`
- Le lien de réinitialisation a la forme `PUBLIC_APP_URL/reset-password?token=…` (valable 1 h, usage unique) : la page front correspondante lit `token` et appelle `/auth/password/reset`.

### Projets 🔒

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/projects` | — | `200 Project[]` (mes projets, plus récents d'abord) |
| POST | `/projects` | `{ name, description? }` | `201 Project` |
| GET | `/projects/{id}` | — | `200 Project` |
| PATCH | `/projects/{id}` | `{ name?, description? }` | `200 Project` |
| DELETE | `/projects/{id}` | — | `204` (supprime aussi ses médias) |

`Project` = `{ id, ownerId, name, description, mediaCount, createdAt, updatedAt }`. Un enseignant peut **lire** (jamais modifier) un projet rendu pour un devoir de sa classe.

### Médias 🔒

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/projects/{id}/media` | — | `200 Media[]` |
| POST | `/projects/{id}/media` | `multipart/form-data`, champ `file` | `201 Media` |
| GET | `/media/{id}` | — | `200 Media` |
| GET | `/media/{id}/content` | — | le fichier (bon `Content-Type`) |
| GET | `/media` | — | `200 Media[]` (tous mes médias, 200 au plus) |
| PATCH | `/media/{id}` | `{ isPublic }` | `200 Media` (propriétaire seulement) |
| DELETE | `/media/{id}` | — | `204` |

- Types acceptés : png, jpeg, webp, gif, avif, mp4, webm, mov.
- `Media` = `{ id, projectId, kind: "image" | "video", source: "upload" | "generation", generationJobId, originalFilename, contentType, sizeBytes, createdAt }`

### Documents Layer 🔒

Documents à calques de l'éditeur Layer, rangés dans un projet (propriétaire uniquement). Le contenu (calques, pixels, masques) est un JSON opaque pour l'API.

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET / POST | `/projects/{id}/documents` | `{ name, width, height }` | `200 Document[]` / `201 Document` (vide) |
| GET / PATCH / DELETE | `/documents/{id}` | `{ name?, width?, height? }` | `200 Document` / `204` |
| GET / PUT | `/documents/{id}/content` | corps brut `application/json` (≤ `MAX_UPLOAD_MB`) | le JSON / `200 Document` |
| GET / PUT | `/documents/{id}/thumbnail` | corps brut `image/png` (≤ 2 Mo) | l'image / `204` |

- `Document` = `{ id, projectId, name, width, height, contentSize, hasContent, hasThumbnail, createdAt, updatedAt }` ; `width`/`height` entre 1 et 16 384.
- Chaque enregistrement écrit un nouvel objet puis supprime l'ancien : une sauvegarde interrompue ne corrompt jamais la version précédente.

### Workflows 🔒

Graphes de nœuds de l'atelier, enregistrés par projet (propriétaire uniquement).

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/projects/{id}/workflows` | — | `200 WorkflowSummary[]` (sans le graphe) |
| POST | `/projects/{id}/workflows` | `{ name, graph }` | `201 Workflow` |
| GET | `/projects/{id}/workflows/{workflowId}` | — | `200 Workflow` |
| PATCH | `/projects/{id}/workflows/{workflowId}` | `{ name?, graph }` | `200 Workflow` |

- `graph` = `{ nodes: [{ id, … }], edges: [{ id, source, target, … }], … }` : identifiants non vides et uniques, `source`/`target` doivent désigner un nœud existant ; les autres champs (`type`, `data`, `position`, `viewport`…) sont libres.
- `WorkflowSummary` = `{ id, projectId, name, createdAt, updatedAt }` ; `Workflow` = `WorkflowSummary` + `graph`.

### Génération IA

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/catalog/models` | — | `200 { provider, models: Model[] }` |
| POST 🔒 | `/generations` | `{ model, prompt, projectId, options? }` | `202 Job` |
| GET 🔒 | `/generations?projectId=` | — | `200 Job[]` |
| GET 🔒 | `/generations/{id}` | — | `200 Job` (avec `outputs: Media[]`) |

- `Model` = `{ id, kind, label, description, promptRequired, options: [{ name, values, default, required }], available }`. Le front construit son formulaire à partir de `options` et grise les modèles `available: false`.
- Modèles : `flux-kontext-pro`, `flux-kontext-max`, `gpt-4o-image` (image) ; `veo3-fast`, `veo3-quality` (vidéo) ; `image-upscale` (option `imageUrl` : URL **publique** de l'image).
- `Job` = `{ id, projectId, kind, model, prompt, options, status: "queued" | "running" | "succeeded" | "failed", error, provider, createdAt, updatedAt, outputs }`
- Parcours : `POST` → `202` avec `status: "running"` → interroger `GET /generations/{id}` toutes les 3 à 5 s → `succeeded` : les fichiers sont copiés dans le projet (`outputs`, et `GET /projects/{id}/media`) ; `failed` : raison dans `error`. Une vidéo peut prendre plusieurs minutes ; abandon au bout de 45 min.
- Les URL de KIE expirent après 14 jours : le serveur télécharge donc les résultats dans notre stockage. Le navigateur ne voit jamais la clé KIE.

### Espaces éducatifs 🔒

Rôles d'organisation : `owner`, `admin` (gèrent membres et classes), `teacher` (crée des classes), `student`. Rôles de classe : `teacher`, `student` ; les `owner`/`admin` de l'organisation sont enseignants de toutes ses classes.

| Méthode | Route | Corps | Qui |
|---|---|---|---|
| GET / POST | `/organizations` | `{ name }` | tous (le créateur devient `owner`) |
| GET / PATCH / DELETE | `/organizations/{id}` | `{ name }` | membres / owner+admin / owner |
| GET / POST | `/organizations/{id}/members` | `{ email, role }` | owner, admin, teacher (lecture) ; owner, admin (ajout) |
| PATCH / DELETE | `/organizations/{id}/members/{userId}` | `{ role }` | owner, admin ; chacun peut se retirer (le dernier owner ne peut pas partir) |
| POST | `/organizations/{id}/classes` | `{ name, description? }` | owner, admin, teacher |
| GET | `/classes?organizationId=` | — | mes classes |
| POST ⏱ | `/classes/join` | `{ joinCode }` | tous (rejoint comme `student`) |
| GET / PATCH / DELETE | `/classes/{id}` | `{ name?, description?, archived? }` | membres / enseignants |
| POST | `/classes/{id}/join-code` | — | enseignants (nouveau code) |
| GET / POST | `/classes/{id}/members` | `{ email, role }` | membres / enseignants |
| DELETE | `/classes/{id}/members/{userId}` | — | enseignants ; un élève peut partir |
| GET / POST | `/classes/{id}/assignments` | `{ title, instructions?, dueAt? }` | membres / enseignants |
| GET / PATCH / DELETE | `/assignments/{id}` | `{ title?, instructions?, dueAt? }` (`dueAt: null` retire l'échéance) | membres / enseignants |
| PUT / DELETE | `/assignments/{id}/submission` | `{ projectId, note? }` | élève (avec un de **ses** projets) |
| GET | `/assignments/{id}/submissions` | — | enseignants : tous ; élève : le sien |
| PATCH | `/submissions/{id}` | `{ feedback?, grade? }` | enseignants |

- `Organization` = `{ id, name, myRole, memberCount, classCount, createdAt }`
- `Class` = `{ id, organizationId, organizationName, name, description, joinCode (enseignants seulement), myRole, studentCount, archived, createdAt }`
- `Assignment` = `{ id, classId, title, instructions, dueAt, submissionCount, mySubmittedAt, createdAt, updatedAt }`
- `Submission` = `{ id, assignmentId, studentId, studentName, projectId, projectName, note, feedback, grade, submittedAt, reviewedAt }`. Un nouveau rendu remplace le précédent et efface la correction.
- `Member` = `{ userId, email, displayName, role, joinedAt }`

### GraphLabs : assistant, galeries de classe, Battle Prompt 🔒

| Méthode | Route | Corps | Accès |
|---|---|---|---|
| GET / DELETE | `/chat/messages?projectId=` | — | mes messages (projet facultatif) |
| POST ⏱ | `/chat/messages` | `{ content, projectId?, contextPrompt? }` | `201 { userMessage, assistantMessage }` ; `503` sans `ANTHROPIC_API_KEY` |
| GET | `/classes/{id}/gallery` | — | membres de la classe |
| GET / POST | `/classes/{id}/battles` | `{ mode: "guess_prompt" \| "brief_vote", title?, brief?, challengerAId?, challengerBId?, presetIndex? }` | membres de la classe |
| POST ⏱ | `/battles/{id}/entries` | `{ prompt?, mediaId?, imageUrl? }` | membres (les deux duellistes s’ils sont désignés) |
| PATCH | `/battles/{id}/status` | `{ status: "open" \| "voting" \| "finished" }` | enseignant·es et auteur·rice de la manche |
| POST | `/battles/{id}/vote` | `{ entryId }` | membres, pas pour sa propre participation |

- **Assistant de prompt** : chaque message est envoyé au modèle de langage avec les 12 derniers échanges et le prompt présent sur le canevas ; la réponse contient un conseil et un prompt prêt à l’emploi (`suggestedPrompt`). En cas d’échec, rien n’est enregistré.
- **Score des duels** (« retrouver le prompt ») : le modèle compare le sens du prompt proposé au prompt de référence et renvoie un score de 0 à 100 avec un commentaire. Sans modèle, ou si l’appel échoue, la participation est enregistrée sans score et seul le vote de la classe compte.
- **Confidentialité** : un média n’est visible des camarades que si l’élève a rendu publics **sa galerie** (`PATCH /auth/me { galleryPublic }`) **et ce média** (`PATCH /media/{id} { isPublic }`). Les deux sont privés par défaut.

### Clés API et budgets 🔒

Les générations sont payées avec une clé KIE : celle de l’utilisateur, de l’une de ses classes ou de l’un de ses établissements. Le serveur n’a pas de clé propre. Une clé est vérifiée auprès de KIE avant d’être enregistrée, chiffrée (AES-256-GCM, `SECRETS_KEY`), et n’est jamais renvoyée : seul un indice (`••••1a2b`) l’est.

| Méthode | Route | Corps | Accès |
|---|---|---|---|
| GET | `/billing/sources` | — | les sources de paiement utilisables et le reste du mois (`remaining`, `null` sans plafond) |
| GET / PUT / DELETE | `/billing/keys/me` | `{ apiKey?, monthlyLimit? }` | la clé personnelle |
| GET / PUT / DELETE | `/billing/keys/{organization\|class}/{id}` | `{ apiKey?, monthlyLimit?, memberMonthlyLimit? }` | owners/admins de l’établissement ; enseignant·es de la classe |
| GET | `/billing/keys/…/balance` | — | solde du compte KIE (`{ credits }`) |
| GET | `/billing/keys/{scope}/{id}/members` | — | dépenses du mois et budget de chaque membre |
| PUT | `/billing/keys/{scope}/{id}/members/{userId}` | `{ monthlyLimit }` (`null` : budget par défaut) | budget individuel |

- **Budgets** en crédits KIE par mois calendaire (UTC) : un plafond global pour la clé et, pour une classe ou un établissement, un plafond par membre (valeur par défaut + exceptions). Une génération est refusée en `402 budget_exceeded` si elle dépasserait l’un d’eux.
- **Coût** : estimé avant l’envoi d’après la grille KIE (`creditsEstimate` dans le catalogue), puis remplacé par le coût réel renvoyé par KIE (`creditsConsumed`). Les générations échouées ne comptent pas.
- **Images d’entrée** : `POST /generations` accepte `inputMediaIds` (ids de vos images). Le catalogue indique pour chaque modèle combien il en prend (`imageInputs: { min, max }` : Flux 0–1, GPT-4o 0–5, Veo 0–2 pour la première et la dernière image, agrandissement exactement 1). Le fournisseur les reçoit sous forme de liens signés et temporaires (6 h), `GET /public/media/{id}?exp=…&sig=…`, valables sans session pour cette seule image.
- **Génération** : `POST /generations` accepte `billing: { scope: "user" | "class" | "organization", scopeId? }` ; sans ce champ, la première source disponible paie. Sans aucune clé : `503`.

### Liste d'attente (publique)

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| POST ⏱ | `/waitlist` | `{ email, audience? }` | `202 { status: "registered" }` |

`audience` : `student` \| `teacher` \| `institution` \| `creator` \| `other`. Idempotent, sans révéler si l'email était déjà inscrit.

## Utilisation depuis le front (Vite)

Recommandé : un proxy Vite. Front et API partagent alors la même origine, donc le cookie fonctionne sans configuration particulière.

```ts
// apps/web/vite.config.ts
import { defineConfig } from "vite";
export default defineConfig({
  server: {
    proxy: {
      "/api": "http://127.0.0.1:3000",
      "/health": "http://127.0.0.1:3000",
    },
  },
});
```

Sans proxy : appeler `http://127.0.0.1:3000` depuis une page servie sur `http://127.0.0.1:5173` (même nom d'hôte, sinon le navigateur n'envoie pas le cookie) avec `credentials: "include"`.

Client minimal :

```ts
const API = import.meta.env.VITE_API_URL ?? "";   // "" avec le proxy Vite

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");

  const res = await fetch(`${API}/api/v1${path}`, { ...init, headers, credentials: "include" });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw Object.assign(new Error(body?.error?.message ?? res.statusText), {
      status: res.status,
      code: body?.error?.code,
    });
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

// await api("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
// const me = await api<User>("/auth/me");                 // 401 => non connecté
// const form = new FormData(); form.append("file", file);
// await api(`/projects/${id}/media`, { method: "POST", body: form });
// <img src={`${API}/api/v1/media/${mediaId}/content`} />  // le cookie suffit
```

## Organisation du code

```text
src/
├── main.rs            # démarrage : config, base, worker, serveur HTTP
├── lib.rs             # assemblage de l'état (utilisé aussi par les tests)
├── config.rs          # variables d'environnement
├── error.rs           # AppError → réponses JSON homogènes
├── extract.rs         # Json / Path avec rejets au format d'erreur de l'API
├── rate_limit.rs      # limitation de débit en mémoire par IP
├── worker.rs          # suivi des générations, copie des résultats, purge des sessions
├── auth/              # sessions, cookie, garde CSRF, Argon2, jetons aléatoires
├── routes/            # handlers HTTP (validation, droits, codes de statut)
├── modules/           # accès aux données par domaine (+ catalogue de modèles)
└── adapters/          # stockage (local/S3), fournisseur IA (KIE), envoi d'emails
migrations/            # schéma SQL, appliqué au démarrage
tests/api.rs           # tests d'intégration
```

## Limites connues

- La limitation de débit est en mémoire : suffisant pour une instance, à déplacer dans Redis si l'API passe à plusieurs instances.
- Génération : seule la génération à partir de texte est câblée (pas encore d'image d'entrée pour Flux/Veo, sauf l'URL publique de l'upscale). Pas de suivi de crédits par utilisateur.
- Les correspondances avec KIE suivent la documentation publique. Elles n'ont pas encore été vérifiées avec une vraie clé : à confirmer au premier essai, en particulier pour Flux Kontext, dont la doc est ambiguë sur l'emplacement du champ `model`.
