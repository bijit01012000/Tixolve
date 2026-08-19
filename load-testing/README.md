# Load Testing (k6)

Two separate scripts, on purpose — they load-test fundamentally different
things and shouldn't share a run:

- **`core-load-test.js`** — tickets CRUD + knowledge search through the
  gateway. Sub-second endpoints, safe to ramp up to real concurrency. This is
  the one that exercises the "Platform Overview" Grafana dashboard
  meaningfully (request rate, p95 latency, error rate, HikariCP pool).
- **`ai-load-test.js`** — chat streaming through the gateway. **Not a
  throughput test.** On local Ollama (see CLAUDE.md §3 — Ollama is the
  dev/test LLM, Claude API is opt-in for demos only) a single response can
  take anywhere from a few seconds to 1-2+ minutes depending on model
  cold-start and this machine's CPU. Runs at 1 VU, generous per-request
  timeout, and exists to put non-trivial data through the RAG dashboard
  panels (embedding latency, retrieval hit rate, escalation rate) — not to
  simulate concurrent chat users. Running this with more than a couple of
  VUs against local Ollama will just queue requests behind each other.

## Prerequisites

The full stack must be up (`docker-compose up -d`) including Keycloak, since
both scripts authenticate via the Resource Owner Password Credentials grant
against the seeded `user@tixolve.local` account — the same dev-only shortcut
noted in `docs/BUILD_LOG.md` Phase 1 (`directAccessGrantsEnabled: true` on
the `tixolve-spa` client, so no browser PKCE flow is needed for this).

## Running

```bash
# Install k6: https://k6.io/docs/get-started/installation/

# Core CRUD + search load test (default: ramps to 10 VUs over ~2 minutes)
k6 run load-testing/core-load-test.js

# AI/RAG path — single VU, exercises the RAG dashboard, expect it to be slow
k6 run load-testing/ai-load-test.js

# Override defaults (gateway URL, Keycloak URL, credentials, VU/duration)
k6 run -e BASE_URL=http://localhost:8080 -e VUS=20 -e DURATION=3m load-testing/core-load-test.js
```

Watch the Grafana dashboards (`http://localhost:3001`, admin/admin) while a
run is active — that's the actual point of these scripts existing.
