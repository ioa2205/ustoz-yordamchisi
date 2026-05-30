# syntax=docker/dockerfile:1.7

# Single image, two entrypoints — the API Fly app and the worker Fly app both
# pull this image and select the right entrypoint via the target stage
# (`api` vs `worker`). See `.fly/api.toml` and `.fly/worker.toml`.
#
# Build a stage explicitly:
#   docker build -t backend:api    --target=api    -f backend/Dockerfile .
#   docker build -t backend:worker --target=worker -f backend/Dockerfile .

ARG NODE_VERSION=20.18.1

# ─── deps ──────────────────────────────────────────────────────────────────
FROM node:${NODE_VERSION}-bookworm-slim AS deps
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.12.3 --activate

# Copy workspace metadata first so the pnpm fetch step caches separately from
# the source tree.
COPY pnpm-lock.yaml package.json pnpm-workspace.yaml ./
COPY backend/package.json backend/
COPY packages/zod-schemas/package.json packages/zod-schemas/
COPY packages/types/package.json packages/types/ 2>/dev/null || true
COPY packages/observability/package.json packages/observability/ 2>/dev/null || true
COPY packages/config/package.json packages/config/ 2>/dev/null || true

RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# ─── build ─────────────────────────────────────────────────────────────────
FROM deps AS build
WORKDIR /app

COPY . .

# Generate Prisma client + compile TS for the backend package and the
# workspace packages it imports.
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm --filter backend... build

# Strip dev deps so the runtime stage is small. `--prod` won't work cleanly
# across the workspace, so prune in-place.
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm prune --prod || true

# ─── runtime base ──────────────────────────────────────────────────────────
FROM node:${NODE_VERSION}-bookworm-slim AS runtime-base
WORKDIR /app

ENV NODE_ENV=production \
    NODE_OPTIONS=--enable-source-maps

# `dumb-init` reaps zombies + forwards SIGTERM cleanly so Fly's grace period
# actually lets BullMQ workers drain.
RUN apt-get update \
 && apt-get install -y --no-install-recommends dumb-init openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/backend/dist ./backend/dist
COPY --from=build /app/backend/package.json ./backend/package.json
COPY --from=build /app/backend/prisma ./backend/prisma

USER node
ENTRYPOINT ["dumb-init", "--"]

# ─── api ───────────────────────────────────────────────────────────────────
FROM runtime-base AS api
ENV WORKER_MODE=off
EXPOSE 3001
CMD ["node", "backend/dist/main.js"]

# ─── worker ────────────────────────────────────────────────────────────────
FROM runtime-base AS worker
ENV WORKER_MODE=on
CMD ["node", "backend/dist/main.worker.js"]
