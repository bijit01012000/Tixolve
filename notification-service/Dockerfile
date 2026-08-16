###############################################################################
# MULTI-STAGE DOCKERFILE — notification-service
# Identical structure to the other services' Dockerfiles.
###############################################################################

FROM maven:3.9-eclipse-temurin-21-alpine AS builder

WORKDIR /build

COPY pom.xml ./pom.xml

# All declared module pom.xmls must be present — Maven needs the full project graph
COPY api-gateway/pom.xml          ./api-gateway/pom.xml
COPY auth-service/pom.xml         ./auth-service/pom.xml
COPY ticket-service/pom.xml       ./ticket-service/pom.xml
COPY knowledge-service/pom.xml    ./knowledge-service/pom.xml
COPY chat-service/pom.xml         ./chat-service/pom.xml
COPY notification-service/pom.xml ./notification-service/pom.xml

RUN mvn -pl notification-service -am dependency:go-offline -B --no-transfer-progress || true

COPY notification-service/src ./notification-service/src
RUN mvn -pl notification-service -am clean package -DskipTests --no-transfer-progress

FROM eclipse-temurin:21-jre-alpine AS runtime

WORKDIR /app

RUN addgroup -S tixolve && adduser -S tixolve -G tixolve
USER tixolve

COPY --from=builder /build/notification-service/target/*.jar app.jar

EXPOSE 8085

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD wget --spider -q http://localhost:8085/actuator/health || exit 1

ENTRYPOINT ["java", \
  "-XX:+UseContainerSupport", \
  "-XX:MaxRAMPercentage=75.0", \
  "-Djava.security.egd=file:/dev/./urandom", \
  "-jar", "app.jar"]
