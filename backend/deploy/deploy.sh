#!/usr/bin/env bash
# Puts the current code of both repos on the server (deploy.md §7): pulls,
# builds, migrates, starts. The first deploy and every later one are the same
# command:
#
#   bash fe-be/backend/deploy/deploy.sh            # branch main
#   BRANCH=develop bash fe-be/backend/deploy/deploy.sh
#   NO_PULL=1 bash fe-be/backend/deploy/deploy.sh  # deploy what is checked out
#
# Expects fe-be and ai side by side in one folder, each with its .env
# (make-env.sh), and the Vertex key at /etc/legalmate/gcp-vertex-key.json.
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
FE_BE=$ROOT/fe-be
AI=$ROOT/ai
BRANCH=${BRANCH:-main}
NETWORK=legalai_net
GCP_KEY=/etc/legalmate/gcp-vertex-key.json

step() { printf '\n== %s\n' "$*"; }
fail() {
  echo "ERROR: $*" >&2
  exit 1
}
env_value() { grep -E "^$2=" "$1" | tail -n1 | cut -d= -f2-; }

step "Checking the configuration"
for file in "$FE_BE/backend/.env" "$AI/.env"; do
  [[ -f $file ]] || fail "$file is missing — run deploy/make-env.sh first."
done
for key in SMTP_USER SMTP_PASS KEYCLOAK_SMTP_USER KEYCLOAK_SMTP_PASSWORD \
  KEYCLOAK_SMTP_FROM MAIL_FROM WEB_DOMAIN API_DOMAIN AUTH_DOMAIN; do
  [[ -n $(env_value "$FE_BE/backend/.env" "$key") ]] ||
    fail "$key is empty in fe-be/backend/.env."
done
[[ -n $(env_value "$AI/.env" GCP_PROJECT_ID) ]] ||
  fail "GCP_PROJECT_ID is empty in ai/.env."
# A bind mount of a missing file makes Docker create a folder in its place,
# and Vertex then fails with an unreadable error much later.
[[ -f $GCP_KEY ]] || fail "$GCP_KEY is missing (the Vertex AI key, deploy.md §7)."

if [[ -z ${NO_PULL:-} ]]; then
  for repo in "$FE_BE" "$AI"; do
    step "Pulling $(basename "$repo") ($BRANCH)"
    git -C "$repo" fetch origin
    git -C "$repo" checkout "$BRANCH"
    git -C "$repo" pull --ff-only origin "$BRANCH"
  done
fi

docker network inspect "$NETWORK" >/dev/null 2>&1 || docker network create "$NETWORK"

cd "$FE_BE/backend"
dc() { docker compose -f docker-compose.yml -f docker-compose.prod.yml "$@"; }

step "Databases and storage"
dc up -d db mongo minio
until dc exec -T db sh -c 'pg_isready -q -U "$POSTGRES_USER"'; do sleep 2; done
dc exec -T db sh -c '
  psql -U "$POSTGRES_USER" -tAc "SELECT 1 FROM pg_database WHERE datname = '"'keycloak'"'" | grep -q 1 ||
    psql -U "$POSTGRES_USER" -c "CREATE DATABASE keycloak"'

# One image at a time: building both at once can run an 8 GB server out of
# memory next to the running stack.
step "Building the backend"
dc build backend migrate
step "Building the frontend"
dc build frontend

step "Migrations"
dc run --rm migrate

# Before Elasticsearch and the AI service, while memory is still free: a
# first start that dies halfway through creating Keycloak's tables leaves
# them half made, and every later start fails on "already exists"
# (deploy.md §7.8 says how to start that database over).
step "Keycloak"
dc up -d keycloak
for _ in $(seq 1 60); do
  logs=$(docker logs "$(dc ps -q keycloak)" 2>&1 | tail -n 200)
  grep -q 'started in' <<<"$logs" && break
  grep -q 'Failed to start server' <<<"$logs" && {
    tail -n 30 <<<"$logs"
    fail "Keycloak did not start (log above)."
  }
  sleep 5
done
grep -q 'started in' <<<"$logs" || fail "Keycloak still not up after 5 minutes: dc logs keycloak"

# Sign in with Google: the realm file is imported once, so the keys (often
# added after the first deploy) go in through the Admin API, every time —
# the script only changes what differs (keycloak-auth.md).
if [[ -n $(env_value .env GOOGLE_CLIENT_ID) ]]; then
  step "Sign in with Google"
  dc run --rm migrate npm run keycloak:google
fi

step "AI service and Elasticsearch"
(cd "$AI" && docker compose up -d --build)

step "Backend, frontend, Caddy"
dc up -d backend frontend caddy

step "Running"
dc ps --format 'table {{.Name}}\t{{.Status}}'
(cd "$AI" && docker compose ps --format 'table {{.Name}}\t{{.Status}}')
echo
echo "fe-be $(git -C "$FE_BE" log --oneline -1)"
echo "ai    $(git -C "$AI" log --oneline -1)"
echo "Site: https://$(env_value .env WEB_DOMAIN)"
