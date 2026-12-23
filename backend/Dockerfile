# Stage 1: Build executable JAR with Maven Wrapper
FROM eclipse-temurin:25-jdk-alpine AS build

# Alpine's BusyBox wget lacks GNU --quiet, which mvnw passes by default.
RUN apk add --no-cache wget ca-certificates

WORKDIR /app

# Copy Maven wrapper and pom first to leverage Docker layer caching
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw && ./mvnw -B dependency:go-offline

COPY src/ src/
RUN ./mvnw -B package -DskipTests

# Stage 2: Minimal non-root Java 25 runtime
FROM eclipse-temurin:25-jre-alpine

RUN addgroup -S kabanko && adduser -S kabanko -G kabanko

WORKDIR /app
COPY --from=build --chown=kabanko:kabanko /app/target/*.jar /app/app.jar

USER kabanko

EXPOSE 8080
ENV PORT=8080

ENTRYPOINT ["sh", "-c", "exec java -XX:MaxRAMPercentage=75.0 -Dserver.port=${PORT:-8080} -jar /app/app.jar --spring.profiles.active=prod"]
