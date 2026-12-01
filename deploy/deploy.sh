#!/usr/bin/env bash
# Ships the committed code to the server and rebuilds the stack.
#   deploy/deploy.sh user@host [ssh-key]
# Uses `git archive`, so only committed files are sent; deploy/.env stays on the server.
set -euo pipefail
target=${1:?usage: deploy/deploy.sh user@host [ssh-key]}
key=${2:-$HOME/.ssh/id_ed25519_epitaph_deploy}
dir=/opt/epitaph
ssh_cmd=(ssh -i "$key" -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new "$target")

cd "$(git rev-parse --show-toplevel)"
rev=$(git rev-parse --short HEAD)
echo "Deploying $rev to $target:$dir"
git archive --format=tar HEAD | "${ssh_cmd[@]}" "mkdir -p $dir/src.new && tar -x -C $dir/src.new"
"${ssh_cmd[@]}" bash -s -- "$dir" "$rev" <<'REMOTE'
set -euo pipefail
dir=$1; rev=$2
test -f "$dir/.env" || { echo "Missing $dir/.env (copy deploy/.env.example)"; exit 1; }
rm -rf "$dir/src.old"; [ -d "$dir/src" ] && mv "$dir/src" "$dir/src.old"
mv "$dir/src.new" "$dir/src"
ln -sf "$dir/.env" "$dir/src/deploy/.env"
echo "$rev" > "$dir/REVISION"
cd "$dir/src/deploy"
docker compose up -d --build --remove-orphans
docker image prune -f >/dev/null
docker compose ps
REMOTE
