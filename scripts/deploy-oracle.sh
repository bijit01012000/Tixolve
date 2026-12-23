#!/usr/bin/env bash
# =============================================================================
# deploy-oracle.sh — run ON the Oracle VM after cloning the repo.
#
#   git clone <your-repo-url> tixolve && cd tixolve
#   ./scripts/deploy-oracle.sh
#
# Does: .env creation (interactive) -> LLM check -> build + start -> model pull
#       -> demo seed (first run only) -> smoke test. Safe to re-run.
#
# Prereqs (see scripts/oracle/cloud-init.yml): docker + compose >= 2.24, git,
# OCI Security List allowing TCP 80 and 443.
# =============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

ARCH=$(uname -m)
[ "$ARCH" = "aarch64" ] || echo "note: expected ARM (aarch64) for Oracle Always-Free; continuing on $ARCH"
command -v docker >/dev/null || { echo "error: docker not installed"; exit 1; }
docker compose version >/dev/null 2>&1 || { echo "error: docker compose plugin missing"; exit 1; }

# ---------------------------------------------------------------- .env ------
FIRST_RUN=no
if [ ! -f .env ]; then
  FIRST_RUN=yes
  PUBLIC_IP=$(curl -4 -fsS --max-time 5 https://ifconfig.me || true)
  DEFAULT_HOST=""
  # sslip.io resolves 1-2-3-4.sslip.io to 1.2.3.4 — a free hostname, no signup.
  [ -n "$PUBLIC_IP" ] && DEFAULT_HOST="${PUBLIC_IP//./-}.sslip.io"

  echo "Creating .env (Enter accepts the default)"
  read -rsp "OPENCODE_API_KEY (hidden): " ZEN_KEY; echo
  read -rp "OPENCODE_CHAT_MODEL [deepseek-v4.1-flash-free]: " ZEN_MODEL
  ZEN_MODEL=${ZEN_MODEL:-deepseek-v4.1-flash-free}
  read -rp "Public hostname, no https:// [$DEFAULT_HOST]: " HOST
  HOST=${HOST:-$DEFAULT_HOST}
  [ -n "$ZEN_KEY" ] && [ -n "$HOST" ] || { echo "error: API key and hostname are required"; exit 1; }

  (umask 077; cat > .env <<ENV
# Plain "docker compose ..." on this VM includes the HTTPS overlay
COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml

# OpenCode Zen — powers chat in the demo (no local chat model needed)
OPENCODE_API_KEY=$ZEN_KEY
OPENCODE_CHAT_MODEL=$ZEN_MODEL
CHAT_SPRING_PROFILES_ACTIVE=docker,opencode

# One public origin; Caddy routes by path
PUBLIC_HOST=$HOST
PUBLIC_FRONTEND_URL=https://$HOST
PUBLIC_GATEWAY_URL=https://$HOST
PUBLIC_KEYCLOAK_URL=https://$HOST
CORS_ALLOWED_ORIGINS=https://$HOST
ENV
  )
  echo ".env written (600)."
else
  echo ".env exists — keeping it. (To change the hostname: docker compose down -v, delete .env, re-run.)"
fi
set -a; source .env; set +a
: "${PUBLIC_HOST:?missing from .env — delete .env and re-run}"
: "${COMPOSE_FILE:?missing from .env — delete .env and re-run}"
BASE="https://$PUBLIC_HOST"
docker compose config -q || { echo "error: compose config invalid (needs Docker Compose >= 2.24)"; exit 1; }

# ---------------------------------------------------------------- LLM -------
# Free Zen models get renamed or withdrawn, so check before a long build.
echo "→ checking chat model $OPENCODE_CHAT_MODEL"
LLM_CODE=$(curl -s -o /dev/null -w '%{http_code}' --max-time 60 \
  https://opencode.ai/zen/v1/chat/completions \
  -H "Authorization: Bearer $OPENCODE_API_KEY" -H 'Content-Type: application/json' \
  -d "{\"model\":\"$OPENCODE_CHAT_MODEL\",\"max_tokens\":16,\"messages\":[{\"role\":\"user\",\"content\":\"Say OK\"}]}" || true)
if [ "$LLM_CODE" != "200" ]; then
  echo "WARNING: chat model returned HTTP $LLM_CODE — chat will not work until this is fixed."
  echo "  Current models: curl -s https://opencode.ai/zen/v1/models | jq -r '.data[].id' | grep free"
  echo "  Edit OPENCODE_CHAT_MODEL / OPENCODE_API_KEY in .env, then: docker compose up -d chat-service"
fi

# ---------------------------------------------------------------- build -----
# One image at a time: parallel Maven builds can exhaust a 2 OCPU / 12 GB VM.
echo "→ building images one at a time (the first run is slow)"
for svc in auth-service api-gateway ticket-service knowledge-service chat-service notification-service frontend; do
  echo "   building $svc"
  docker compose build --quiet "$svc"
done
echo "→ starting all services"
docker compose up -d

echo "→ waiting for everything to report healthy…"
DEADLINE=$((SECONDS + 1800))
while :; do
  NOT_OK=$(docker compose ps -a --format '{{.Health}}' | grep -cE '^(unhealthy|starting)$' || true)
  HEALTHY=$(docker compose ps --format '{{.Health}}' | grep -cx 'healthy' || true)
  if [ "$NOT_OK" = "0" ] && [ "$HEALTHY" -ge 13 ]; then break; fi
  [ $SECONDS -ge $DEADLINE ] && { echo "timeout waiting for health"; docker compose ps -a; exit 1; }
  sleep 10
done
docker compose ps --format '{{.Name}}: {{.Status}}'

# ---------------------------------------------------------------- models ----
echo "→ pulling nomic-embed-text (embeddings only; chat uses Zen)"
docker compose exec -T ollama ollama pull nomic-embed-text >/dev/null

# ---------------------------------------------------------------- seed ------
if [ "$FIRST_RUN" = yes ]; then
  echo "→ seeding demo tickets"
  ./scripts/reseed-demo-data.sh | tail -7
else
  echo "→ keeping existing tickets (reset with ./scripts/reseed-demo-data.sh)"
fi

# ---------------------------------------------------------------- smoke -----
# Through the public URL, so this also covers DNS, the certificate and Caddy.
code() { curl -s -o /dev/null -w '%{http_code}' --max-time 15 "$BASE$1" || true; }
echo "→ waiting for the HTTPS certificate"
for _ in $(seq 1 18); do [ "$(code /)" = "200" ] && break; sleep 10; done

FAILED=no
check() {
  local got; got=$(code "$2")
  if [ "$got" = "$3" ]; then echo "  ok    $1"; else echo "  FAIL  $1: got $got, expected $3"; FAILED=yes; fi
}
check "frontend"                       /                       200
check "gateway rejects anonymous call" /api/tickets            401
check "keycloak realm"                 /realms/tixolve         200
check "keycloak admin is hidden"       /admin/                 404
ISSUER=$(curl -s --max-time 15 "$BASE/realms/tixolve/.well-known/openid-configuration" | jq -r .issuer 2>/dev/null || true)
if [ "$ISSUER" = "$BASE/realms/tixolve" ]; then echo "  ok    token issuer"
else echo "  FAIL  token issuer: '$ISSUER'"; FAILED=yes; fi

if [ "$FAILED" = yes ]; then
  echo
  echo "Some checks failed. Usual causes: ports 80/443 closed in the OCI Security List,"
  echo "or no certificate yet (docker compose logs caddy). Fix, then re-run this script."
  exit 1
fi

cat <<DONE

===============================================================
 READY: $BASE
 Login: admin@tixolve.local / Admin@123
 Next : upload the demo PDF on the Knowledge page. On your laptop:
   python3 scripts/generate-demo-handbook.py /tmp/tixolve-handbook.pdf
===============================================================
DONE
