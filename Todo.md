# Todo — EPITAPH

Site en production sur [epitaph.fr](https://epitaph.fr).

## En cours

- [ ] **GraphLabs** (voir la section Studios)

## Production

- [ ] Brancher un vrai service d’e-mail : le lien de réinitialisation du mot de passe n’apparaît que dans les logs.
- [ ] Permettre d’attribuer le rôle administrateur (la page `/admin` est inaccessible pour l’instant).
- [ ] Copier les sauvegardes hors du serveur, et mettre en place supervision et alertes.
- [ ] Limitation de débit partagée (Redis) si l’API tourne sur plusieurs instances.
- [ ] Tests du front : aucun test automatisé dans `apps/web`, et pas de vérification manuelle dans les navigateurs courants.

## Landing

- [ ] Remplacer `apps/web/public/graphlab/demo-video-1.mp4` (c’est une page HTML, pas une vidéo).
- [ ] Ajouter un menu sous 1 280 px de large.
- [ ] Rendre la maquette du hero lisible sur mobile.
- [ ] Bas du « g » coupé dans le titre.
- [ ] Donner une cible aux ancres `#app-*` et `#epitaph-studios`.
- [ ] Héberger les images nous-mêmes au lieu de les charger depuis Unsplash.
- [ ] Aligner les modèles cités sur ceux que l’API propose réellement.

## Génération IA

- [ ] Vérifier l’adaptateur KIE avec une vraie clé (notamment le format attendu par Flux Kontext).
- [ ] Historique détaillé de la consommation et alertes quand un budget approche de sa limite.

## Studios

### GraphLabs

- [x] Suppression de workflows (API `DELETE /projects/{id}/workflows/{workflow_id}` + bouton dans le studio).
- [ ] Liens depuis la section GraphLabs de la landing vers `/apps/graphlabs`.

### Layer

- [ ] Groupes de calques.
- [ ] Styles de calque (ombre, contour…).
- [ ] Filtres (flou, netteté, bruit).
- [ ] Import/export PSD.
- [ ] Édition du texte directement sur le canevas.
- [ ] `/apps/layer` doit renvoyer vers `/apps/layer/studio`.

### Atelier `/app`

- [ ] Brancher les documents et les canevas sur l’API (ils sont encore stockés dans `localStorage`).

### Applications à construire

- [ ] Forma, Motion, Campaign, Orbit et Collective (seules les pages d’aperçu existent).

## Éducation (Aula)

- [ ] Groupes.
- [ ] Parcours pédagogiques.
- [ ] Grilles d’évaluation.
- [ ] Notifications par e-mail.
- [ ] Vérification manuelle dans les navigateurs.
