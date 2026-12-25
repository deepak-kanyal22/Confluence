# syntax=docker/dockerfile:1

# Confluence runs as one long-lived Node process with SQLite and local uploads.
# Build for the target architecture (the app ships native Prisma/sharp
# binaries), and mount persistent storage at /data at runtime.

FROM node:20-bookworm-slim AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
    DATABASE_URL="file:/tmp/build.db"
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

FROM node:20-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    DATABASE_URL="file:/tmp/build.db" \
    AUTH_SECRET="build-only-placeholder-not-used-at-runtime-0000000000"
# Prisma needs OpenSSL at build time to detect the engine ABI. Without it the
# build stage falls back to debian-openssl-1.1.x, but `npm ci` in the deps
# stage generated the OpenSSL 3 engine for bookworm, so page generation fails.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
# Baked into static metadata routes (robots.txt, sitemap.xml) at build time.
ARG APP_URL
ENV APP_URL=${APP_URL}
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:20-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /data \
 && chown node:node /data
COPY --from=builder --chown=node:node /app/package.json /app/package-lock.json ./
COPY --from=builder --chown=node:node /app/next.config.ts /app/tsconfig.json ./
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/.next ./.next
COPY --from=builder --chown=node:node /app/prisma ./prisma
COPY --chmod=755 deploy/docker-entrypoint.sh /usr/local/bin/confluence-entrypoint
USER node
EXPOSE 3000
ENTRYPOINT ["confluence-entrypoint"]
