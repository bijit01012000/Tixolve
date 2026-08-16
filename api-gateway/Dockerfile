###############################################################################
# MULTI-STAGE DOCKERFILE — api-gateway
#
# Stage 1 (builder): Maven build inside a JDK container — produces a fat JAR.
# Stage 2 (runtime): Minimal JRE image — only the JAR, no build tools.
#
# INTERVIEW NOTE:
#   Multi-stage builds keep the final image small (~200MB vs ~600MB).
#   The builder stage is discarded — credentials, source code, and build tools
#   never end up in the production image layer history.
###############################################################################

# ── Stage 1: Build ────────────────────────────────────────────────────────────
# Use the official Maven image — includes both Maven and JDK 21.
# Build context is the repo ROOT (set in docker-compose.yml) so the parent
# pom.xml is reachable. Without the parent POM, Maven can't resolve the BOM.
FROM maven:3.9-eclipse-temurin-21-alpine AS builder

WORKDIR /build

# Copy parent POM first — required by all child modules for dependency resolution.
# This layer is cached independently so it's only invalidated if the parent POM changes.
COPY pom.xml ./pom.xml

# Maven reads the root pom.xml <modules> list and expects ALL declared module
# pom.xml files to exist — even when only building one module.
# Copy every module pom.xml here. Source is copied only for the target module.
COPY api-gateway/pom.xml          ./api-gateway/pom.xml
COPY auth-service/pom.xml         ./auth-service/pom.xml
COPY ticket-service/pom.xml       ./ticket-service/pom.xml
COPY knowledge-service/pom.xml    ./knowledge-service/pom.xml
COPY chat-service/pom.xml         ./chat-service/pom.xml
COPY notification-service/pom.xml ./notification-service/pom.xml

# Pre-download dependencies for api-gateway only (-pl = project list)
RUN mvn -pl api-gateway -am dependency:go-offline -B --no-transfer-progress || true

# Copy source only for this service, then build
COPY api-gateway/src ./api-gateway/src
RUN mvn -pl api-gateway -am clean package -DskipTests --no-transfer-progress

# ── Stage 2: Runtime ──────────────────────────────────────────────────────────
FROM eclipse-temurin:21-jre-alpine AS runtime

WORKDIR /app

# Non-root user for security — never run application containers as root
RUN addgroup -S tixolve && adduser -S tixolve -G tixolve
USER tixolve

# Copy only the compiled JAR from the builder stage
COPY --from=builder /build/api-gateway/target/*.jar app.jar

# Port the gateway listens on (must match SERVER_PORT env var)
EXPOSE 8080

# JVM flags:
#   -XX:+UseContainerSupport      → JVM reads cgroup limits (not host RAM)
#   -XX:MaxRAMPercentage=75.0     → Use up to 75% of container memory for heap
#   -Djava.security.egd=...       → Faster startup on Linux (non-blocking RNG)
ENTRYPOINT ["java", \
  "-XX:+UseContainerSupport", \
  "-XX:MaxRAMPercentage=75.0", \
  "-Djava.security.egd=file:/dev/./urandom", \
  "-jar", "app.jar"]
