###############################################################################
# MULTI-STAGE DOCKERFILE — frontend
#
# Stage 1 (builder): Vite production build inside a Node container.
# Stage 2 (runtime): nginx serving the static bundle.
#
# INTERVIEW NOTE — build-time vs runtime config:
#   Vite inlines every import.meta.env.VITE_* reference into the built JS at
#   compile time — there is no server process to read environment variables
#   from at container start. So these have to be Docker build ARGs (baked into
#   the image), not runtime `environment:` entries in docker-compose.yml like
#   the Java services use. The trade-off: changing a VITE_* value means
#   rebuilding the image, not just restarting the container. Acceptable for a
#   single-environment local/demo setup; a real multi-environment deployment
#   would either build once per environment or switch to a runtime-injected
#   config (e.g. a small config.js fetched before the app boots).
###############################################################################

# ── Stage 1: Build ────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /build

# Separate dependency install step — cached unless package*.json changes
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ARG VITE_API_URL=http://localhost:8080
ARG VITE_KEYCLOAK_URL=http://localhost:8180
ARG VITE_KEYCLOAK_REALM=tixolve
ARG VITE_KEYCLOAK_CLIENT=tixolve-spa
ENV VITE_API_URL=$VITE_API_URL \
    VITE_KEYCLOAK_URL=$VITE_KEYCLOAK_URL \
    VITE_KEYCLOAK_REALM=$VITE_KEYCLOAK_REALM \
    VITE_KEYCLOAK_CLIENT=$VITE_KEYCLOAK_CLIENT

RUN npm run build

# ── Stage 2: Runtime ──────────────────────────────────────────────────────────
FROM nginx:1.27-alpine AS runtime

COPY --from=builder /build/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --retries=8 --start-period=10s \
  CMD wget --spider -q http://127.0.0.1:80/ || exit 1
