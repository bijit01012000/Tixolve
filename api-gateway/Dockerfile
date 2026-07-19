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
FROM eclipse-temurin:21-jdk-alpine AS builder

WORKDIR /build

# Copy only the POM first to leverage Docker layer caching.
# Dependencies are re-downloaded only when pom.xml changes, not on every code change.
COPY pom.xml .
COPY ../pom.xml /parent-pom.xml

# Pre-download dependencies (this layer is cached as long as pom.xml doesn't change)
RUN mvn dependency:go-offline -B --no-transfer-progress -f pom.xml 2>/dev/null || true

# Now copy source and build
COPY src ./src
RUN mvn clean package -DskipTests --no-transfer-progress

# ── Stage 2: Runtime ──────────────────────────────────────────────────────────
FROM eclipse-temurin:21-jre-alpine AS runtime

WORKDIR /app

# Non-root user for security — never run application containers as root
RUN addgroup -S tixolve && adduser -S tixolve -G tixolve
USER tixolve

# Copy only the compiled JAR from the builder stage
COPY --from=builder /build/target/*.jar app.jar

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
