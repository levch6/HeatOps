# ── Stage 1: install all dependencies ─────────────────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app

# Copy workspace manifests (monorepo root + each workspace)
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/

RUN npm ci

# ── Stage 2: build ─────────────────────────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

WORKDIR /app/apps/api

# Generate Prisma client into node_modules
RUN npx prisma generate

# Build NestJS app (webpack → dist/main.js)
RUN npm run build

# Compile seed.ts separately (nest build only bundles src/)
RUN npx tsc prisma/seed.ts \
      --rootDir prisma \
      --outDir dist/seed \
      --module commonjs \
      --target ES2021 \
      --esModuleInterop \
      --skipLibCheck \
      --moduleResolution node

# ── Stage 3: runner ─────────────────────────────────────────────────────────
FROM node:20-alpine AS runner
RUN apk add --no-cache dumb-init

WORKDIR /app/apps/api
ENV NODE_ENV=production

# All deps (includes prisma CLI for migrate deploy, ts-node if ever needed)
COPY --from=builder /app/node_modules /app/node_modules

# Compiled app bundle + compiled seed
COPY --from=builder /app/apps/api/dist ./dist

# Prisma schema, migrations, and config (needed by prisma migrate deploy)
COPY --from=builder /app/apps/api/prisma ./prisma
COPY --from=builder /app/apps/api/prisma.config.ts ./

# Entrypoint script
COPY apps/api/docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh

EXPOSE 3001
ENTRYPOINT ["dumb-init", "--"]
CMD ["./docker-entrypoint.sh"]
