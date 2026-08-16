###############################################################################
# MULTI-STAGE DOCKERFILE — ticket-service
# Identical structure to auth-service/Dockerfile.
###############################################################################

FROM maven:3.9-eclipse-temurin-21-alpine AS builder

WORKDIR /build

COPY pom.xml ./pom.xml

# All declared modules must be present for Maven to resolve the project graph
COPY api-gateway/pom.xml          ./api-gateway/pom.xml
COPY auth-service/pom.xml         ./auth-service/pom.xml
COPY ticket-service/pom.xml       ./ticket-service/pom.xml
COPY knowledge-service/pom.xml    ./knowledge-service/pom.xml
COPY chat-service/pom.xml         ./chat-service/pom.xml
COPY notification-service/pom.xml ./notification-service/pom.xml

RUN mvn -pl ticket-service -am dependency:go-offline -B --no-transfer-progress || true

COPY ticket-service/src ./ticket-service/src
RUN mvn -pl ticket-service -am clean package -DskipTests --no-transfer-progress

FROM eclipse-temurin:21-jre-alpine AS runtime

WORKDIR /app

RUN addgroup -S tixolve && adduser -S tixolve -G tixolve
USER tixolve

COPY --from=builder /build/ticket-service/target/*.jar app.jar

EXPOSE 8082

ENTRYPOINT ["java", \
  "-XX:+UseContainerSupport", \
  "-XX:MaxRAMPercentage=75.0", \
  "-Djava.security.egd=file:/dev/./urandom", \
  "-jar", "app.jar"]
