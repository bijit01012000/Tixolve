# Deployment Runbook — Remote Demo Environments

> This project deploys as **one `docker-compose.yml` on any Docker host** — no Kubernetes, no per-service services. Every public URL is centralized in a handful of `PUBLIC_*` environment variables, so a remote environment is a single `.env` change plus a rebuild.
>
> LLM for demos: **Claude API** (`CHAT_SPRING_PROFILES_ACTIVE=docker,claude`, billed per use) — Ollama runs only for *embeddings* (small, cheap). Keep `ollama` service running; skip pulling any chat model.

---

## 1. The three public URLs (the entire config surface)

A browser touches three URLs. Locally they are three ports; remotely they are one HTTPS origin (section 3):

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

## 3. How a remote deploy is wired

`docker-compose.prod.yml` is an overlay on the dev compose file. It adds **Caddy** (automatic HTTPS) and unpublishes every other port, so only 80 and 443 are public. All three `PUBLIC_*` URLs are the same origin:

| Path | Goes to |
|---|---|
| `/realms/*`, `/resources/*` | Keycloak |
| `/admin/*`, `/realms/master/*` | 404 (dev admin credentials, never exposed) |
| `/api/*`, `/ws/*` | api-gateway |
| everything else | frontend |

**HTTPS is required.** `keycloak-js` needs the browser's Web Crypto API for PKCE, which browsers only provide on `https://` or `localhost`. Login over `http://<vm-ip>` fails.

`scripts/deploy-oracle.sh` writes `.env`, builds, starts, seeds and smoke-tests. It works on any Linux VM with Docker Compose 2.24+.

## 4. Smoke test (5 minutes, in order)

1. Frontend loads at `PUBLIC_FRONTEND_URL`, login redirects to Keycloak, `admin@tixolve.local / Admin@123` signs in
2. Dashboard shows seeded tickets
3. Generate + upload the demo PDF:
   ```bash
   python3 scripts/generate-demo-handbook.py /tmp/tixolve-handbook.pdf
   ```
   Upload via the Knowledge page; status goes PENDING → PROCESSING → COMPLETED
4. Chat: ask *"What is the warranty period for the TIX-4400?"* → streamed answer citing the handbook (via Claude)
5. Escalation: ask something the docs can't answer → ticket auto-created + notification appears
6. Tickets page: update a status → notification + `ticket_events` timeline

## 5. Teardown (cost discipline)

- On hourly-billed VMs (Hetzner): `docker compose down` (keep) or snapshot, then **destroy the VM** — the next demo re-deploys from this runbook.
- Volumes are disposable by design; the entire environment is reproducible from repo + scripts + Ollama model pulls.

## 6. Target-specific notes

### Oracle Cloud Always Free (ARM)
The A1 allowance was reportedly halved in June 2026 to **2 OCPU / 12GB**. Check the current limit in the console before sizing the VM. The stack is estimated (not measured) to need 6-8GB.

1. Create an Ubuntu `VM.Standard.A1.Flex` instance (2 OCPU / 12GB, public IPv4, your SSH key). Under advanced options, paste `scripts/oracle/cloud-init.yml` as the cloud-init script.
2. VNIC -> subnet -> Security List: add ingress rules for **TCP 80 and 443** from `0.0.0.0/0`. The certificate check comes from the internet, so do not limit port 80 to your own IP.
3. SSH in as `ubuntu` and run:
   ```bash
   cloud-init status --wait
   git clone https://github.com/bijit01012000/Tixolve.git tixolve && cd tixolve
   ./scripts/deploy-oracle.sh
   ```
   Press Enter at the hostname prompt to use a free `<ip>.sslip.io` name, or enter your own domain pointing at the VM.
4. Demo per section 4.

- **Changing the hostname** needs a fresh realm import: `docker compose down -v`, delete `.env`, re-run. This deletes all demo data.
- **Chat uses paid Claude API credits.** Set a low monthly spend limit in the Claude Console, because the demo logins are public.
- **Demo logins are in this public repo**, so anyone with the URL can sign in. Run `docker compose stop` between demos.
- Oracle can reclaim idle free VMs, so check that it is still running before an interview.

### GitHub Codespaces (fallback — 120 core-h/month free)
- Use a devcontainer with `privileged: true` (docker-in-docker), machine size ≥ 8GB.
- x86 — build images inside the codespace.
- Uses the dev compose file (GitHub provides HTTPS). Set `PUBLIC_*` to the forwarded-port origins Keycloak will accept (`https://<codespace>-3000.app.github.dev` etc.). Each new codespace origin changes → keep the realm import on a fresh DB (always true in a codespace).

### Local dev reset (what happened once already)
Docker Desktop can reset its data store (update/repair). On this repo the recovery path is exactly:
```bash
docker compose up -d --build
docker compose exec ollama ollama pull tinyllama   # only for local Ollama chat
docker compose exec ollama ollama pull nomic-embed-text
./scripts/reseed-demo-data.sh
```
Everything else (images, realm, bucket init) rebuilds itself from source.
