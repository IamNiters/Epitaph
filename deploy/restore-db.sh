#!/usr/bin/env bash
# Restores a database dump made by backup.sh (replaces the current data).
#   sudo /opt/epitaph/src/deploy/restore-db.sh /opt/epitaph/backups/db/epitaph_YYYY-MM-DD_HHMM.dump
set -euo pipefail
dump=${1:?usage: restore-db.sh <file.dump>}
cd /opt/epitaph/src/deploy
docker compose stop api
docker compose exec -T postgres pg_restore -U epitaph -d epitaph --clean --if-exists --no-owner < "$dump"
docker compose start api
echo "restored $dump"
