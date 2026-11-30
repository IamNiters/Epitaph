#!/bin/sh
# Exécuté par l'image officielle postgres au premier démarrage (volume vide).
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
  -v owner_password="$EPITAPH_OWNER_PASSWORD" \
  -v api_password="$EPITAPH_API_PASSWORD" \
  -f /epitaph/bootstrap.sql
