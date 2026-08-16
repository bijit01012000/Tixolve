#!/bin/bash
###############################################################################
# init-databases.sh
# Mounted at /docker-entrypoint-initdb.d/ in the Postgres container.
# Postgres runs this script ONCE on first startup to create all service DBs.
#
# INTERVIEW NOTE: In production each service would use a separate RDS instance
# with separate credentials and no network path between DB instances.
# Here we share one container with separate databases — dev-only shortcut.
###############################################################################

set -e

echo ">>> Initializing Tixolve databases..."

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<-EOSQL

    -- Keycloak needs its own DB (Keycloak manages its own schema internally)
    CREATE DATABASE keycloak_db;

    -- auth-service DB (Phase 1)
    CREATE DATABASE auth_db;

    -- Future service DBs — created now so services can start without DB errors
    -- Uncomment as each phase is built:
    CREATE DATABASE ticket_db;       -- Phase 2: ticket-service
    CREATE DATABASE knowledge_db;    -- Phase 4: knowledge-service (also hosts pgvector)
    CREATE DATABASE chat_db;         -- Phase 5: chat-service
    CREATE DATABASE notification_db; -- Phase 6: notification-service

    -- Grant the shared user access to all DBs
    GRANT ALL PRIVILEGES ON DATABASE keycloak_db    TO tixolve;
    GRANT ALL PRIVILEGES ON DATABASE auth_db        TO tixolve;
    GRANT ALL PRIVILEGES ON DATABASE ticket_db      TO tixolve;
    GRANT ALL PRIVILEGES ON DATABASE knowledge_db   TO tixolve;
    GRANT ALL PRIVILEGES ON DATABASE chat_db        TO tixolve;
    GRANT ALL PRIVILEGES ON DATABASE notification_db TO tixolve;

EOSQL

# Enable pgvector extension in knowledge_db.
# Must be done as a separate connection to that database.
# The extension binary is pre-installed in the pgvector/pgvector:pg16-alpine image.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname knowledge_db <<-EOSQL
    CREATE EXTENSION IF NOT EXISTS vector;
EOSQL

echo ">>> All databases created and pgvector extension enabled in knowledge_db."
