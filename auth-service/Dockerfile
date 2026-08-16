###############################################################################
# MULTI-STAGE DOCKERFILE — auth-service
# Identical structure to api-gateway/Dockerfile.
# All services use the same multi-stage pattern for consistency.
###############################################################################

# ── Stage 1: Build ────────────────────────────────────────────────────────────
# Build context is repo ROOT — parent pom.xml must be accessible.
FROM maven:3.9-eclipse-temurin-21-alpine AS builder

WORKDIR /build

COPY pom.xml ./pom.xml

# Maven needs all declared module pom.xml files present to scan the project graph
COPY api-gateway/pom.xml          ./api-gateway/pom.xml
COPY auth-service/pom.xml         ./auth-service/pom.xml
COPY ticket-service/pom.xml       ./ticket-service/pom.xml
COPY knowledge-service/pom.xml    ./knowledge-service/pom.xml
COPY chat-service/pom.xml         ./chat-service/pom.xml
COPY notification-service/pom.xml ./notification-service/pom.xml

RUN mvn -pl auth-service -am dependency:go-offline -B --no-transfer-progress || true

COPY auth-service/src ./auth-service/src
RUN mvn -pl auth-service -am clean package -DskipTests --no-transfer-progress

# ── Stage 2: Runtime ──────────────────────────────────────────────────────────
FROM eclipse-temurin:21-jre-alpine AS runtime

WORKDIR /app

RUN addgroup -S tixolve && adduser -S tixolve -G tixolve
USER tixolve

COPY --from=builder /build/auth-service/target/*.jar app.jar

EXPOSE 8081

ENTRYPOINT ["java", \
  "-XX:+UseContainerSupport", \
  "-XX:MaxRAMPercentage=75.0", \
  "-Djava.security.egd=file:/dev/./urandom", \
  "-jar", "app.jar"]
