# syntax=docker/dockerfile:1.7

ARG NODE_IMAGE=node:22-bookworm-slim

FROM ${NODE_IMAGE} AS deps
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl \
 && rm -rf /var/lib/apt/lists/*

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
COPY e2e/package.json e2e/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/i18n/package.json packages/i18n/package.json
COPY packages/observability/package.json packages/observability/package.json
COPY packages/types/package.json packages/types/package.json
COPY packages/ui/package.json packages/ui/package.json
COPY packages/zod-schemas/package.json packages/zod-schemas/package.json

RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

FROM deps AS build
WORKDIR /app

COPY . .

RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm --filter backend db:generate \
 && pnpm --filter backend build \
 && for package in observability i18n zod-schemas; do \
      mkdir -p "/runtime-packages/$package/src"; \
      pnpm exec tsc -p "packages/$package/tsconfig.json" \
        --noEmit false \
        --outDir "/runtime-packages/$package/src" \
        --declaration false \
        --declarationMap false \
        --sourceMap false; \
      sed 's/\.ts"/.js"/g' "packages/$package/package.json" \
        > "/runtime-packages/$package/package.json"; \
    done \
 && cp packages/i18n/src/*.json /runtime-packages/i18n/src/ \
 && pnpm --filter backend deploy --prod /prod/backend \
 && cd /prod/backend \
 && node node_modules/prisma/build/index.js generate --schema prisma/schema.prisma

FROM ${NODE_IMAGE} AS runtime
WORKDIR /app/backend

ARG GIT_SHA=dev
ENV NODE_ENV=production \
    NODE_OPTIONS=--enable-source-maps \
    GIT_SHA=${GIT_SHA}

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl dumb-init openssl \
 && rm -rf /var/lib/apt/lists/*

COPY --from=build /prod/backend/node_modules ./node_modules
COPY --from=build /runtime-packages /runtime-packages
COPY --from=build /app/backend/dist ./dist
COPY --from=build /app/backend/package.json ./package.json
COPY --from=build /app/backend/prisma ./prisma

RUN for package in observability i18n zod-schemas; do \
      target="$(readlink -f "node_modules/@app/$package")"; \
      rm -rf "$target/src"; \
      cp -R "/runtime-packages/$package/." "$target/"; \
    done \
 && rm -rf /runtime-packages

USER node
ENTRYPOINT ["dumb-init", "--"]

EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
    CMD curl -fsS http://localhost:3001/health/live || exit 1

CMD ["node", "dist/main.js"]
