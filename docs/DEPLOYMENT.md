# Deployment Runbook — Remote Demo Environments

> This project deploys as **one `docker-compose.yml` on any Docker host** — no Kubernetes, no per-service services. Every public URL is centralized in a handful of `PUBLIC_*` environment variables, so a remote environment is a single `.env` change plus a rebuild.
>
> LLM for demos: **OpenCode Zen API** (`CHAT_SPRING_PROFILES_ACTIVE=docker,opencode`) — Ollama runs only for *embeddings* (small, cheap). Keep `ollama` service running; skip pulling any chat model.

---

## 1. The three public URLs (the entire config surface)

A browser only ever touches three hosts. Everything keys off these:

| `.env` var | Meaning | Flows into |
|---|---|---|
| `PUBLIC_FRONTEND_URL` | SPA origin (where the user browses) | Keycloak realm import → `tixolve-spa` redirect URIs; CORS list |
| `PUBLIC_GATEWAY_URL` | api-gateway base (where API calls go) | Frontend image build arg (`VITE_API_URL`) |
| `PUBLIC_KEYCLOAK_URL` | Keycloak as seen by browsers | Gateway issuer validation + frontend build arg |
| `CORS_ALLOWED_ORIGINS` | Comma list of browser origins for the gateway | Gateway CORS |

Mechanics that make this work:
- **Keycloak realm import substitutes env vars**: `keycloak/realm-export.json` contains `${PUBLIC_FRONTEND_URL:-http://localhost:3000}/*` in the spa client's redirect URIs (verified against Keycloak 24.0.5). Substitution happens at first-boot realm import — **so a remote deploy must start with a fresh `keycloak_db`** (default on a new VM).
- **Vite env vars are baked at image build time** (compose passes them as build args) — changing a public URL requires rebuilding the frontend image, not just restarting it.
- **Gateway CORS** comes from the environment — no rebuild.

## 2. Image architecture

Your Mac builds **arm64** images (Apple Silicon). Match the target:
- **ARM VM (e.g. Oracle A1)** — compose `build` on the VM directly; multi-stage Dockerfiles compile there. Simplest and always correct.
- **x86 VM** — same, or build once with `docker buildx build --platform linux/amd64` and push to a registry. Building on the target is simpler: `git clone` + `docker compose build`.

## 3. Deploy checklist (any target)

```bash
# 1. Clone + configure
git clone <repo> tixolve && cd tixolve
cp .env .env.local 2>/dev/null || true   # .env is gitignored — create fresh
cat >> .env <<'EOF'
OPENCODE_API_KEY=<your-key>
CHAT_SPRING_PROFILES_ACTIVE=docker,opencode
OPENCODE_CHAT_MODEL=glm-5.2
PUBLIC_FRONTEND_URL=https://<public-frontend-origin>
PUBLIC_GATEWAY_URL=https://<public-gateway-origin>
PUBLIC_KEYCLOAK_URL=https://<public-keycloak-origin>
CORS_ALLOWED_ORIGINS=https://<public-frontend-origin>
EOF

# 2. Build + start (fresh volumes on a new host = realm imports with PUBLIC urls)
docker compose up -d --build

# 3. Pull ONLY the embedding model (chat uses Zen)
docker compose exec ollama ollama pull nomic-embed-text

# 4. Seed demo data (once healthy)
./scripts/reseed-demo-data.sh
```

**Exposing ports:** for a quick demo, opening `8080` + `8180` + `3000` and using `http://<vm-ip>:PORT` URLs works as long as the three `PUBLIC_*` values match exactly what the browser uses. For a cleaner single-origin setup, put a reverse proxy (Caddy/nginx) in front with HTTPS and route `/` → frontend, `/api` + `/ws` → gateway, `/realms` + auth paths → Keycloak — then set all `PUBLIC_*` to the same origin. Plain HTTP works fine for the interview demo; HTTPS everywhere is the production story.

## 4. Smoke test (5 minutes, in order)

1. Frontend loads at `PUBLIC_FRONTEND_URL`, login redirects to Keycloak, `admin@tixolve.local / Admin@123` signs in
2. Dashboard shows seeded tickets
3. Generate + upload the demo PDF:
   ```bash
   python3 scripts/generate-demo-handbook.py /tmp/tixolve-handbook.pdf
   ```
   Upload via the Knowledge page; status goes PENDING → PROCESSING → COMPLETED
4. Chat: ask *"What is the warranty period for the TIX-4400?"* → streamed answer citing the handbook (fast, via Zen)
5. Escalation: ask something the docs can't answer → ticket auto-created + notification appears
6. Tickets page: update a status → notification + `ticket_events` timeline

## 5. Teardown (cost discipline)

- On hourly-billed VMs (Hetzner): `docker compose down` (keep) or snapshot, then **destroy the VM** — the next demo re-deploys from this runbook.
- Volumes are disposable by design; the entire environment is reproducible from repo + scripts + Ollama model pulls.

## 6. Target-specific notes

### Oracle Cloud Always Free (ARM, 4 OCPU / 24GB) — fast path
1. Create the A1 instance with `scripts/oracle/cloud-init.yml` pasted as user-data (installs Docker, opens instance-level iptables for 3000/8080/8180).
2. In the OCI console (VNIC → subnet → Security List), add ingress rules for **TCP 3000 / 8080 / 8180** from your interview location's IP (or 0.0.0.0/0 for the demo day). The cloud-init script cannot do this — it's cloud-side only.
3. SSH in, then three commands:
   ```bash
   git clone <your-repo-url> tixolve && cd tixolve
   ./scripts/deploy-oracle.sh          # interactive: Zen key + origins → builds → seeds → smokes
   ```
4. Verify from your laptop that the public origins answer, then demo per §4.
- Free forever; ARM matches Mac-built images. If signup fails, see Codespaces below.

### GitHub Codespaces (fallback — 120 core-h/month free)
- Use a devcontainer with `privileged: true` (docker-in-docker), machine size ≥ 8GB.
- x86 — build images inside the codespace.
- Set `PUBLIC_*` to the forwarded-port origins Keycloak will accept (`https://<codespace>-3000.app.github.dev` etc.). Each new codespace origin changes → keep the realm import on a fresh DB (always true in a codespace).

### Local dev reset (what happened once already)
Docker Desktop can reset its data store (update/repair). On this repo the recovery path is exactly:
```bash
docker compose up -d --build
docker compose exec ollama ollama pull tinyllama   # only for local Ollama chat
docker compose exec ollama ollama pull nomic-embed-text
./scripts/reseed-demo-data.sh
```
Everything else (images, realm, bucket init) rebuilds itself from source.
