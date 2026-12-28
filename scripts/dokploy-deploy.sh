#!/usr/bin/env bash
# Deploys one image tag to one Dokploy Compose service and waits until it is
# live. Used by .github/workflows/deploy.yml and rollback.yml.
#
#   DOKPLOY_URL DOKPLOY_TOKEN DOKPLOY_COMPOSE_ID APP_URL IMAGE_TAG scripts/dokploy-deploy.sh
#
# Talks to the Dokploy API with curl. The CLI (0.30.7) answers 400 on
# `deployment all-by-compose`, so it is not used (docs/deployment.md, section 8).
# The service's environment holds secrets, so it is never printed and goes to
# the API from a file, not on the command line.
set -euo pipefail

: "${DOKPLOY_URL:?}" "${DOKPLOY_TOKEN:?}" "${DOKPLOY_COMPOSE_ID:?}" "${APP_URL:?}" "${IMAGE_TAG:?}"
[[ "$IMAGE_TAG" =~ ^[0-9a-f]{7,40}$ ]] || { echo "IMAGE_TAG must be a commit sha" >&2; exit 1; }

api() { curl -fsS -H "x-api-key: $DOKPLOY_TOKEN" -H 'Content-Type: application/json' "$@"; }
get() { api "$DOKPLOY_URL/api/$1"; }
post() { api -o /dev/null -X POST "$DOKPLOY_URL/api/$1" --data @"$2"; }
tmp="${RUNNER_TEMP:-$(mktemp -d)}"
echo "Deploying $IMAGE_TAG"

# 1. IMAGE_TAG in the service's environment, every other line kept.
current="$(get "compose.one?composeId=$DOKPLOY_COMPOSE_ID" | jq -r '.env // ""')"
if grep -q '^IMAGE_TAG=' <<<"$current"; then
    # A whole line anchored at its start, which ${var//} cannot do.
    # shellcheck disable=SC2001
    updated="$(sed "s/^IMAGE_TAG=.*/IMAGE_TAG=$IMAGE_TAG/" <<<"$current")"
else
    updated="${current}"$'\n'"IMAGE_TAG=$IMAGE_TAG"
fi
jq -n --arg id "$DOKPLOY_COMPOSE_ID" --arg env "$updated" '{composeId: $id, env: $env}' >"$tmp/env.json"
post compose.saveEnvironment "$tmp/env.json"
rm -f "$tmp/env.json"

# 2. Deploy, then follow the deployment this run started (not an older one
#    that is already done) until Dokploy finishes it.
latest() { get "deployment.allByCompose?composeId=$DOKPLOY_COMPOSE_ID" | jq -r "sort_by(.createdAt) | last | .$1 // \"\""; }
before="$(latest deploymentId)"
jq -n --arg id "$DOKPLOY_COMPOSE_ID" --arg t "Deploy $IMAGE_TAG" '{composeId: $id, title: $t}' >"$tmp/deploy.json"
post compose.deploy "$tmp/deploy.json"
status=""
for _ in $(seq 1 60); do
    sleep 10
    [[ "$(latest deploymentId)" == "$before" ]] && continue
    status="$(latest status)"
    [[ "$status" == "done" ]] && break
    [[ "$status" == "error" ]] && { echo "Dokploy reports the deployment failed; see its log in Dokploy." >&2; exit 1; }
done
[[ "$status" == "done" ]] || { echo "The deployment did not finish within 10 minutes." >&2; exit 1; }

# 3. The app answers (web runs the migrations before it takes traffic).
for _ in $(seq 1 30); do
    if curl -fsS -o /dev/null "$APP_URL/up"; then
        echo "Live: $APP_URL ($IMAGE_TAG)"
        exit 0
    fi
    sleep 10
done
echo "$APP_URL/up did not answer 200 within 5 minutes." >&2
exit 1
