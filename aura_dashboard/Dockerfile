# syntax=docker/dockerfile:1.7

# -----------------------------------------------------------------------------
# Stage 1: Build static React + TypeScript + Tailwind frontend (dist/)
# -----------------------------------------------------------------------------
FROM node:22-alpine AS frontend-builder
WORKDIR /app/frontend

COPY frontend/package.json ./
RUN npm install --no-audit --no-fund

COPY frontend/ ./
RUN npm run build

# -----------------------------------------------------------------------------
# Stage 2: Build static Go single binary embedding frontend/dist
# -----------------------------------------------------------------------------
FROM golang:1.23-alpine AS backend-builder
WORKDIR /app/backend

RUN apk add --no-cache ca-certificates

COPY backend/go.mod ./
COPY backend/ ./
COPY --from=frontend-builder /app/frontend/dist ./web/dist

RUN go mod tidy && \
    CGO_ENABLED=0 GOOS=linux go build \
      -trimpath \
      -ldflags="-s -w" \
      -o /out/aura-dashboard \
      ./cmd/server

# -----------------------------------------------------------------------------
# Stage 3: Minimal runtime image executing as non-root user
# -----------------------------------------------------------------------------
FROM alpine:3.20

RUN apk add --no-cache ca-certificates tzdata && \
    addgroup -g 10001 -S aura && \
    adduser -u 10001 -S -G aura -H -s /sbin/nologin aura && \
    mkdir -p /data && \
    chown -R aura:aura /data

COPY --from=backend-builder /out/aura-dashboard /usr/local/bin/aura-dashboard

WORKDIR /data
USER aura:aura

EXPOSE 8099

ENV PORT=8099 \
    DATA_DIR=/data \
    DEMO_MODE=false

ENTRYPOINT ["/usr/local/bin/aura-dashboard"]
