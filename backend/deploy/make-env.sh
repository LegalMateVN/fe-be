#!/usr/bin/env bash
# Writes the server's fe-be/backend/.env and ai/.env from the two
# .env.example files (deploy.md §7): every URL from the domain, fresh random
# passwords and secrets, and empty lines for the keys only a person can fill
# in. Run once, on the server, before the first deploy:
#
#   bash fe-be/backend/deploy/make-env.sh legalmate.id.vn you@gmail.com
#
# The second argument is the address Let's Encrypt writes to about the
# certificates. Refuses to overwrite an existing .env (FORCE=1 to do it
# anyway — new passwords no longer match a database that already exists).
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "Usage: $0 <domain> <email for Let's Encrypt>" >&2
  exit 1
fi
DOMAIN=$1
ACME_EMAIL=$2

ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
BACKEND_ENV=$ROOT/fe-be/backend/.env
AI_ENV=$ROOT/ai/.env

for file in "$BACKEND_ENV" "$AI_ENV"; do
  if [[ -e $file && ${FORCE:-} != 1 ]]; then
    echo "$file already exists; not touching it (FORCE=1 to overwrite)." >&2
    exit 1
  fi
done

secret() { openssl rand -hex "$1"; }

# Sets KEY=value, replacing an uncommented KEY= line if there is one.
set_kv() {
  local file=$1 key=$2 value=$3
  grep -v "^$key=" "$file" >"$file.tmp" || true
  printf '%s=%s\n' "$key" "$value" >>"$file.tmp"
  mv "$file.tmp" "$file"
}

DB_PASSWORD=$(secret 24)
MINIO_ACCESS_KEY=legalmate$(secret 4)
MINIO_SECRET_KEY=$(secret 24)

cp "$ROOT/fe-be/backend/.env.example" "$BACKEND_ENV"
{
  echo
  echo "# ─── Server values written by deploy/make-env.sh on $(date +%F) ───"
} >>"$BACKEND_ENV"
for kv in \
  "DB_USERNAME=postgres" \
  "DB_PASSWORD=$DB_PASSWORD" \
  "DB_PORT=5432" \
  "JWT_SECRET=$(secret 32)" \
  "KEYCLOAK_URL=http://keycloak:8080" \
  "KEYCLOAK_PUBLIC_URL=https://auth.$DOMAIN" \
  "KEYCLOAK_CLIENT_SECRET=$(secret 24)" \
  "KEYCLOAK_ADMIN_PASSWORD=$(secret 16)" \
  "MONGODB_URI=mongodb://mongo:27017/legalai" \
  "MINIO_ACCESS_KEY=$MINIO_ACCESS_KEY" \
  "MINIO_SECRET_KEY=$MINIO_SECRET_KEY" \
  "MINIO_ENDPOINT=minio" \
  "TRUST_PROXY=1" \
  "CORS_ORIGINS=https://$DOMAIN" \
  "FRONTEND_URL=https://$DOMAIN" \
  "BACKEND_PUBLIC_URL=https://api.$DOMAIN" \
  "NEXT_PUBLIC_API_URL=https://api.$DOMAIN" \
  "PAYMENT_WEBHOOK_BASE_URL=https://api.$DOMAIN" \
  "AI_SERVICE_URL=http://legalai_ai_service:8000" \
  "WEB_DOMAIN=$DOMAIN" \
  "API_DOMAIN=api.$DOMAIN" \
  "AUTH_DOMAIN=auth.$DOMAIN" \
  "ACME_EMAIL=$ACME_EMAIL" \
  "SMTP_HOST=smtp.gmail.com" \
  "SMTP_PORT=587" \
  "SMTP_SECURE=false" \
  "SMTP_USER=" \
  "SMTP_PASS=" \
  "MAIL_FROM=" \
  "KEYCLOAK_SMTP_HOST=smtp.gmail.com" \
  "KEYCLOAK_SMTP_PORT=587" \
  "KEYCLOAK_SMTP_AUTH=true" \
  "KEYCLOAK_SMTP_STARTTLS=true" \
  "KEYCLOAK_SMTP_USER=" \
  "KEYCLOAK_SMTP_PASSWORD=" \
  "KEYCLOAK_SMTP_FROM=" \
  "GOOGLE_CLIENT_ID=" \
  "GOOGLE_CLIENT_SECRET="; do
  set_kv "$BACKEND_ENV" "${kv%%=*}" "${kv#*=}"
done

cp "$ROOT/ai/.env.example" "$AI_ENV"
{
  echo
  echo "# ─── Server values written by fe-be/backend/deploy/make-env.sh on $(date +%F) ───"
} >>"$AI_ENV"
for kv in \
  "APP_ENV=production" \
  "AI_SERVICE_HOST_PORT=127.0.0.1:8000" \
  "ELASTICSEARCH_HOST_PORT=127.0.0.1:9200" \
  "POSTGRES_USER=postgres" \
  "POSTGRES_PASSWORD=$DB_PASSWORD" \
  "MINIO_ACCESS_KEY=$MINIO_ACCESS_KEY" \
  "MINIO_SECRET_KEY=$MINIO_SECRET_KEY" \
  "BACKEND_API_URL=http://legalai_backend:3000" \
  "GCP_KEY_HOST_PATH=/etc/legalmate/gcp-vertex-key.json"; do
  set_kv "$AI_ENV" "${kv%%=*}" "${kv#*=}"
done

chmod 600 "$BACKEND_ENV" "$AI_ENV"

cat <<EOF
Written:
  $BACKEND_ENV
  $AI_ENV

Fill in before the first deploy (nano <file>; deploy.md §7 says where each comes from):
  fe-be/backend/.env  SMTP_USER, SMTP_PASS, MAIL_FROM,
                      KEYCLOAK_SMTP_USER, KEYCLOAK_SMTP_PASSWORD, KEYCLOAK_SMTP_FROM
                      (Keycloak reads its SMTP only on its very first start)
                      optional: AGORA_*, FIREBASE_SERVICE_ACCOUNT_BASE64, PAYOS_*,
                      GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET (sign in with Google)
  ai/.env             GEMINI_API_KEY, GCP_PROJECT_ID, optional TAVILY_API_KEY
  /etc/legalmate/gcp-vertex-key.json   the Vertex AI service account key
EOF
