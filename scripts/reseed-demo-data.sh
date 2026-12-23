#!/usr/bin/env bash
# =============================================================================
# reseed-demo-data.sh — wipe junk tickets and load the realistic demo dataset
#
# Usage:
#   ./scripts/reseed-demo-data.sh
#
# Safe to run any time the stack is up. Touches ticket_db, and adds
# the demo profiles to auth_db if they are missing.
# Reason it exists: k6 load-test runs and chat escalations leave hundreds of
# synthetic rows; the interview demo needs a hand-sized, believable dataset.
# =============================================================================
set -euo pipefail

cd "$(dirname "$0")/.."

if ! docker ps --format '{{.Names}}' | grep -q '^tixolve-postgres$'; then
  echo "error: tixolve-postgres is not running — bring the stack up first (docker compose up -d postgres)" >&2
  exit 1
fi

echo "→ seeding demo tickets (14 tickets across all statuses)…"
docker exec -i tixolve-postgres psql -U tixolve -d ticket_db < scripts/seed-demo-data.sql

echo "→ adding demo user profiles…"
docker exec -i tixolve-postgres psql -q -U tixolve -d auth_db < scripts/seed-demo-users.sql

echo "→ result:"
docker exec tixolve-postgres psql -U tixolve -d ticket_db \
  -c "SELECT status, count(*) FROM tickets GROUP BY status ORDER BY count DESC;"
