# XPand app image. Build on the server: docker compose -f docker-compose.prod.yml build
# Keeps the full node_modules so migrations, the seed and the job scripts run inside the container.
FROM node:22-bookworm-slim AS app
WORKDIR /app
# Optional mirrors for servers inside Iran (set in .env, passed by docker-compose.prod.yml). Empty = official sources.
ARG APT_MIRROR=""
ARG NPM_REGISTRY=""
ARG PRISMA_ENGINES_MIRROR=""
ENV PRISMA_ENGINES_MIRROR=${PRISMA_ENGINES_MIRROR}
RUN if [ -n "$APT_MIRROR" ]; then sed -i "s|http://deb.debian.org|$APT_MIRROR|g" /etc/apt/sources.list.d/debian.sources; fi
RUN if [ -n "$NPM_REGISTRY" ]; then npm config set registry "$NPM_REGISTRY"; fi
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund

COPY . .
# The build does not need the real database; a placeholder URL keeps Prisma happy.
ENV NEXT_TELEMETRY_DISABLED=1
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" AUTH_SECRET="build-time-placeholder-secret-0123456789" npm run build

ENV NODE_ENV=production
EXPOSE 3000
# Apply pending migrations, then serve.
CMD ["sh", "-c", "npx prisma migrate deploy && npm run start -- -p 3000"]
