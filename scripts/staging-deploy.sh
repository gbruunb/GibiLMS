#!/usr/bin/env bash
# Deploys one image to the staging stack on this Mac and waits until it is
# live through the Cloudflare tunnel (docs/deployment.md, section 9). Run by
# the self-hosted runner (deploy.yml, rollback.yml) or by hand:
#
#   IMAGE_TAG=<sha> scripts/staging-deploy.sh
#
# Writes the public URL to $STAGING_DIR/url for the smoke test.
set -euo pipefail

: "${IMAGE_TAG:?}"
[[ "$IMAGE_TAG" =~ ^([0-9a-f]{7,40}|latest)$ ]] || { echo "IMAGE_TAG must be a commit sha" >&2; exit 1; }
STAGING_DIR="${STAGING_DIR:-$HOME/gibilms-staging}"
env_file="$STAGING_DIR/.env"
log="$STAGING_DIR/tunnel.log"
[[ -f "$env_file" ]] || { echo "Missing $env_file (docs/deployment.md, section 9)" >&2; exit 1; }
root="$(cd "$(dirname "$0")/.." && pwd)"
compose=(docker compose -p gibilms-staging -f "$root/docker-compose.prod.yml" -f "$root/docker/staging.compose.yml")
export IMAGE_TAG STAGING_ENV_FILE="$env_file"

# 1. The image CI built for this commit.
docker pull --quiet --platform linux/amd64 "ghcr.io/gbruunb/gibilms:$IMAGE_TAG"

# 2. The tunnel (a launchd agent keeps it running); its address changes when
#    it restarts, so APP_URL follows it on every deploy.
launchctl kickstart "gui/$(id -u)/com.gibilms.staging-tunnel" 2>/dev/null || true
url=""
for _ in $(seq 1 30); do
    url="$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$log" 2>/dev/null | tail -1 || true)"
    [[ -n "$url" ]] && break
    sleep 2
done
[[ -n "$url" ]] || { echo "No tunnel address in $log" >&2; exit 1; }
sed -i '' "s#^APP_URL=.*#APP_URL=$url#" "$env_file"

# 3. New containers; web runs the migrations before it serves.
"${compose[@]}" up -d --remove-orphans --wait --wait-timeout 300

# 4. Live on this machine and through the tunnel.
for _ in $(seq 1 30); do
    if curl -fsS -o /dev/null http://127.0.0.1:8090/up && curl -fs -o /dev/null "$url/up"; then
        echo "$url" >"$STAGING_DIR/url"
        echo "Live: $url ($IMAGE_TAG)"
        exit 0
    fi
    sleep 5
done
echo "Staging did not answer on $url/up" >&2
"${compose[@]}" logs --tail 50 web >&2
exit 1
