# Build context: repository root (see deploy/compose.yaml).
# Builds the front and serves it with Caddy, which also proxies /api to the API
# and handles HTTPS certificates automatically.
FROM node:22-alpine AS build
WORKDIR /web
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci
COPY apps/web ./
RUN npm run build

FROM caddy:2.10-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /web/dist /srv
