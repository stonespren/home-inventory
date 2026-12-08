# syntax=docker/dockerfile:1.7

FROM node:26-slim AS build
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Node 25+ no longer bundles corepack: install the pnpm that package.json pins.
# pnpm's install script links its platform binary; npm 11+ skips scripts of
# global installs unless they're allowed.
RUN npm install -g --no-audit --no-fund --allow-scripts=pnpm \
    "$(node -p 'require("./package.json").packageManager')" && pnpm --version
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --store-dir /pnpm/store
COPY . .
RUN pnpm build && node scripts/runtime-deps.mjs dist/runtime-package.json

# The server bundle inlines its dependencies; only native/Node-only packages
# (see scripts/runtime-deps.mjs) are installed for the runtime image.
FROM node:26-slim AS runtime-deps
WORKDIR /app
COPY --from=build /app/dist/runtime-package.json ./package.json
RUN --mount=type=cache,target=/root/.npm npm install --omit=dev --no-audit --no-fund

FROM node:26-slim AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    STORAGE_PATH=/data/photos
WORKDIR /app
COPY --from=runtime-deps /app/node_modules ./node_modules
COPY --from=runtime-deps /app/package.json ./package.json
COPY --from=build /app/dist/client ./dist/client
COPY --from=build /app/dist/server ./dist/server
COPY drizzle ./drizzle
COPY scripts/start.mjs scripts/migrate.mjs scripts/quiet-aborts.mjs ./scripts/
RUN mkdir -p /data/photos && chown -R node:node /data
USER node
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "scripts/start.mjs"]
