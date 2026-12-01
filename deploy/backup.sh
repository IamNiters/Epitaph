#!/usr/bin/env bash
# Daily backup, run on the server by the epitaph-backup systemd timer:
#   - PostgreSQL: one compressed dump per day, last $KEEP_DAYS kept
#   - Media (S3 bucket): incremental copy; files deleted in the app are kept
# Output: /opt/epitaph/backups/{db,media}
set -euo pipefail
root=/opt/epitaph
out=$root/backups
KEEP_DAYS=${KEEP_DAYS:-14}
cd "$root/src/deploy"
set -a; . "$root/.env"; set +a

mkdir -p "$out/db" "$out/media"
stamp=$(date +%F_%H%M)
docker compose exec -T postgres pg_dump -U epitaph -d epitaph -Fc > "$out/db/epitaph_$stamp.dump.part"
mv "$out/db/epitaph_$stamp.dump.part" "$out/db/epitaph_$stamp.dump"
find "$out/db" -name 'epitaph_*.dump' -mtime +"$KEEP_DAYS" -delete

docker run --rm --network epitaph-prod_default \
  -v "$out/media:/backup" \
  -e RCLONE_CONFIG_SRC_TYPE=s3 \
  -e RCLONE_CONFIG_SRC_PROVIDER=SeaweedFS \
  -e RCLONE_CONFIG_SRC_ENDPOINT=http://s3:8333 \
  -e RCLONE_CONFIG_SRC_ACCESS_KEY_ID=epitaph \
  -e RCLONE_CONFIG_SRC_SECRET_ACCESS_KEY="$S3_SECRET_KEY" \
  rclone/rclone:1.69.1 copy src:epitaph-media /backup --quiet

echo "backup ok: $(du -sh "$out/db/epitaph_$stamp.dump" | cut -f1) database, $(du -sh "$out/media" | cut -f1) media"
