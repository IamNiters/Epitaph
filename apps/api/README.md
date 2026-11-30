# EPITAPH API

API REST Rust / Axum. PostgreSQL pour les données, système de fichiers local pour les médias (adaptateur remplaçable par S3 plus tard).

## Démarrage local

Prérequis : Rust ≥ 1.80, Docker (pour PostgreSQL).

```bash
# depuis la racine du dépôt
docker compose up -d --wait postgres

cd apps/api
cp .env.example .env        # valeurs locales, aucune vraie clé
cargo run                   # migrations appliquées automatiquement au démarrage
```

L'API écoute sur `http://127.0.0.1:3000`. Vérification : `curl http://127.0.0.1:3000/health`.

Commandes utiles : `cargo test`, `cargo clippy --all-targets`, `cargo fmt`.
Réinitialiser la base : `docker compose down -v` puis relancer.

## Configuration (`.env`)

| Variable | Défaut | Rôle |
|---|---|---|
| `APP_ENV` | `development` | `development` ou `production` |
| `API_HOST` / `API_PORT` | `127.0.0.1` / `3000` | Adresse d'écoute |
| `DATABASE_URL` | — (requis) | Connexion PostgreSQL |
| `JWT_SECRET` | — (requis, ≥ 32 car.) | Signature des jetons. Le placeholder est refusé en production |
| `JWT_TTL_HOURS` | `168` | Durée de validité d'un jeton |
| `CORS_ALLOWED_ORIGINS` | `http://127.0.0.1:5173,http://localhost:5173` | Origines du front autorisées |
| `STORAGE_DIR` | `./data/uploads` | Dossier des médias importés |
| `MAX_UPLOAD_MB` | `50` | Taille max d'un fichier importé |
| `RUST_LOG` | `epitaph_api=debug,tower_http=info,info` | Niveau de logs |

## Conventions

- Préfixe : `/api/v1` (sauf `/health`).
- JSON en **camelCase**, dates ISO 8601 UTC, identifiants UUID.
- Authentification : `Authorization: Bearer <token>` (jeton obtenu via register/login).
- Erreurs, toujours au même format :

```json
{ "error": { "code": "validation_error", "message": "email is not valid" } }
```

| HTTP | `code` |
|---|---|
| 401 | `unauthorized`, `invalid_credentials` |
| 404 | `not_found` (aussi pour une ressource d'un autre utilisateur ou un id mal formé) |
| 409 | `conflict` |
| 413 | `payload_too_large` |
| 415 | `unsupported_media_type` |
| 422 | `validation_error` |
| 503 | `service_unavailable` |
| 500 | `internal_error` (détail uniquement dans les logs serveur) |

## Endpoints

🔒 = jeton requis.

### Santé

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/health` | `200 { status, version, environment, checks: { database, aiProvider } }` — `503` si la base est injoignable |

### Authentification

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| POST | `/api/v1/auth/register` | `{ email, password, displayName, role? }` | `201 AuthResponse` |
| POST | `/api/v1/auth/login` | `{ email, password }` | `200 AuthResponse` |
| GET 🔒 | `/api/v1/auth/me` | — | `200 User` |
| PATCH 🔒 | `/api/v1/auth/me` | `{ displayName?, role? }` | `200 User` |

- `password` : 8 à 128 caractères. `displayName` : 1 à 80. `role` : `student` \| `teacher` \| `creator` (défaut `creator`).
- `AuthResponse` = `{ token, tokenType: "Bearer", expiresAt, user: User }`
- `User` = `{ id, email, displayName, role, createdAt, updatedAt }`

### Projets 🔒

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/api/v1/projects` | — | `200 Project[]` (plus récents d'abord) |
| POST | `/api/v1/projects` | `{ name, description? }` | `201 Project` |
| GET | `/api/v1/projects/{id}` | — | `200 Project` |
| PATCH | `/api/v1/projects/{id}` | `{ name?, description? }` | `200 Project` |
| DELETE | `/api/v1/projects/{id}` | — | `204` (supprime aussi ses médias) |

`Project` = `{ id, name, description, mediaCount, createdAt, updatedAt }` — `name` 1 à 120 car., `description` ≤ 2000.

### Médias 🔒

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/api/v1/projects/{id}/media` | — | `200 Media[]` |
| POST | `/api/v1/projects/{id}/media` | `multipart/form-data`, champ `file` | `201 Media` |
| GET | `/api/v1/media/{id}` | — | `200 Media` |
| GET | `/api/v1/media/{id}/content` | — | le fichier (bon `Content-Type`) |
| DELETE | `/api/v1/media/{id}` | — | `204` |

- Types acceptés : `image/png`, `image/jpeg`, `image/webp`, `image/gif`, `image/avif`, `video/mp4`, `video/webm`, `video/quicktime`.
- `Media` = `{ id, projectId, kind: "image" | "video", originalFilename, contentType, sizeBytes, createdAt }`
- `/content` exige le jeton : une balise `<img src>` ne peut pas l'envoyer, il faut récupérer le fichier en `fetch` puis utiliser `URL.createObjectURL(blob)` (voir l'exemple plus bas).

### Catalogue et génération

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/api/v1/catalog/models` | — | `200 { provider, categories: [{ id, label, description, available }] }` |
| POST 🔒 | `/api/v1/generations` | `{ kind: "image" \| "video" \| "upscale", model, prompt, projectId? }` | `202 GenerationJob` |
| GET 🔒 | `/api/v1/generations` | — | `200 GenerationJob[]` |
| GET 🔒 | `/api/v1/generations/{id}` | — | `200 GenerationJob` |

**Aucun fournisseur IA n'est branché pour l'instant** : le catalogue renvoie `available: false`, et `POST /generations` répond `503 service_unavailable`. Rien n'est simulé. Le front peut s'appuyer sur `available` pour afficher l'état « bientôt disponible ». Brancher un fournisseur = implémenter le trait `GenerationProvider` dans `src/adapters/ai.rs`.

`GenerationJob` = `{ id, projectId, kind, model, prompt, status: "queued" | "running" | "succeeded" | "failed", error, createdAt, updatedAt }`

### Liste d'attente (publique)

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| POST | `/api/v1/waitlist` | `{ email, audience? }` | `202 { status: "registered" }` |

`audience` : `student` \| `teacher` \| `institution` \| `creator` \| `other`. Idempotent : réinscrire le même email renvoie la même réponse (sans révéler s'il existait déjà). Pratique pour les CTA « Get Started » de la landing page.

## Utilisation depuis le front (Vite)

Le plus simple : un proxy Vite, pour appeler `/api/...` sans se soucier de CORS ni de l'URL.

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

Sans proxy, appeler directement `http://127.0.0.1:3000` : CORS autorise déjà `localhost:5173` et `127.0.0.1:5173`.

Client minimal :

```ts
const API = import.meta.env.VITE_API_URL ?? "";   // "" avec le proxy Vite

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem("epitaph.token");
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");

  const res = await fetch(`${API}/api/v1${path}`, { ...init, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw Object.assign(new Error(body?.error?.message ?? res.statusText), {
      status: res.status,
      code: body?.error?.code,
    });
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

// Exemples
// const { token } = await api<{ token: string }>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
// const form = new FormData(); form.append("file", file);
// await api(`/projects/${id}/media`, { method: "POST", body: form });
// const blob = await fetch(`${API}/api/v1/media/${mediaId}/content`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.blob());
// img.src = URL.createObjectURL(blob);
```

## Organisation du code

```text
src/
├── main.rs            # démarrage : config, pool PostgreSQL, migrations, serveur
├── config.rs          # lecture et validation des variables d'environnement
├── error.rs           # AppError → réponses JSON homogènes
├── extract.rs         # Json / Path avec rejets au format d'erreur de l'API
├── state.rs           # état partagé (pool, JWT, stockage, fournisseur IA)
├── auth/              # hachage Argon2, JWT HS256, extracteur AuthUser
├── routes/            # handlers HTTP (validation des entrées, codes de statut)
├── modules/           # accès aux données par domaine + validation
└── adapters/          # stockage local des médias, interface fournisseur IA
migrations/            # schéma SQL (sqlx), appliqué au démarrage
```

## Pas encore en place

Redis, stockage S3, fournisseur IA réel, rafraîchissement de jeton / déconnexion côté serveur, réinitialisation de mot de passe, limitation de débit, organisations et espaces éducatifs. À ajouter avant toute mise en production : limitation de débit sur `/auth/*` et `/waitlist`, HTTPS, secret JWT réel.
