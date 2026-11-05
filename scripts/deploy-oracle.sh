#!/usr/bin/env bash
# =============================================================================
# deploy-oracle.sh — run ON the Oracle VM after cloning the repo.
#
#   git clone <your-repo-url> tixolve && cd tixolve
#   ./scripts/deploy-oracle.sh
#
# Does: .env creation (interactive) -> build + start -> model pull -> demo seed
#       -> smoke test. Idempotent: re-running updates and re-verifies.
#
# Prereqs (see scripts/oracle/cloud-init.yml): docker + compose plugin, git,
# OCI Security List allowing TCP 3000/8080/8180 from your IP.
# =============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

ARCH=$(uname -m)
[ "$ARCH" = "aarch64" ] || echo "note: expected ARM (aarch64) for Oracle Always-Free; continuing on $ARCH"
command -v docker >/dev/null || { echo "error: docker not installed"; exit 1; }
docker compose version >/dev/null 2>&1 || { echo "error: docker compose plugin missing"; exit 1; }

PUBLIC_IP=$(curl -s --max-time 5 ifconfig.me || echo "VM_PUBLIC_IP")

echo "==============================================================="
echo " Tixolve — Oracle deploy   (public VM IP: $PUBLIC_IP)"
echo "==============================================================="

# ---------------------------------------------------------------- .env ------
if [ ! -f .env ]; then
  echo "Creating .env (reads values interactively; Enter accepts the default)"
  read -rp "OPENCODE_API_KEY              : " ZEN_KEY
  read -rp "OPENCODE_CHAT_MODEL [glm-5.2] : " ZEN_MODEL; ZEN_MODEL=${ZEN_MODEL:-glm-5.2}
  read -rp "Frontend origin [http://$PUBLIC_IP:3000]: " FE; FE=${FE:-http://$PUBLIC_IP:3000}
  read -rp "Gateway origin  [http://$PUBLIC_IP:8080]: " GW; GW=${GW:-http://$PUBLIC_IP:8080}
  read -rp "Keycloak origin [http://$PUBLIC_IP:8180]: " KC; KC=${KC:-http://$PUBLIC_IP:8180}

  cat > .env <<EOF
# Anthropic (unused when opencode profile active)
ANTHROPIC_API_KEY=your-api-key-here

# OpenCode Zen — powers chat in the demo (no local chat model needed)
OPENCODE_API_KEY=$ZEN_KEY
OPENCODE_CHAT_MODEL=$ZEN_MODEL
CHAT_SPRING_PROFILES_ACTIVE=docker,opencode

# Public URLs — realm import, CORS, frontend build args all derive from these
PUBLIC_FRONTEND_URL=$FE
PUBLIC_GATEWAY_URL=$GW
PUBLIC_KEYCLOAK_URL=$KC
CORS_ALLOWED_ORIGINS=$FE
EOF
  chmod 600 .env
  echo ".env written (600)."
else
  echo ".env exists — keeping it. (Delete .env first to reconfigure.)"
fi
set -a; source .env; set +a

# ---------------------------------------------------------------- build -----
echo "→ building + starting all services (ARM build; ~10-20 min on the free tier)"
docker compose up -d --build 2>&1 | tail -3

echo "→ waiting for everything to report healthy…"
DEADLINE=$((SECONDS + 1800))
while :; do
  NOT_OK=$(docker compose ps --format '{{.Health}}' | grep -cvE 'healthy|^$' || true)
  TOTAL=$(docker compose ps --format '{{.Name}}' | wc -l | tr -d ' ')
  if [ "$NOT_OK" = "0" ] && [ "$TOTAL" -ge 13 ]; then break; fi
  [ $SECONDS -ge $DEADLINE ] && { echo "timeout waiting for health"; docker compose ps; exit 1; }
  sleep 10
done
docker compose ps --format '{{.Name}}: {{.Status}}'

# ---------------------------------------------------------------- models ----
echo "→ pulling nomic-embed-text (embeddings only; chat uses Zen)"
docker compose exec -T ollama ollama pull nomic-embed-text >/dev/null

# ---------------------------------------------------------------- seed ------
echo "→ seeding demo tickets"
./scripts/reseed-demo-data.sh | tail -7

# ---------------------------------------------------------------- smoke -----
echo "→ smoke test (expected: 200 / 401 / 200 / 200)"
printf 'frontend : %s\n' "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/)"
printf 'gateway  : %s (401 = correct, unauthenticated)\n' "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8080/api/tickets)"
printf 'keycloak : %s\n' "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8180/realms/tixolve)"
printf 's3       : %s\n' "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:9000/_localstack/health)"

cat <<EOF

===============================================================
 READY.
   Frontend : $FE          (login admin@tixolve.local / Admin@123)
   Gateway  : $GW
   Keycloak : $KC
 Upload the demo PDF before the interview:
   python3 scripts/generate-demo-handbook.py /tmp/tixolve-handbook.pdf
   → Knowledge page → dropzone
 From YOUR laptop, verify the public origins are reachable:
   curl -s -o /dev/null -w '%{http_code}\n' http://$(curl -s --max-time 5 ifconfig.me):3000/
 (If not: OCI Security List + instance iptables — see docs/DEPLOYMENT.md.)
===============================================================
EOF
