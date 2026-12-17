FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

FROM base AS build
RUN npm install -g pnpm@10.17.1
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/analytics/package.json packages/analytics/package.json
RUN pnpm install --frozen-lockfile
COPY apps/api/tsconfig.json apps/api/tsconfig.json
COPY apps/api/prisma apps/api/prisma
COPY apps/api/src apps/api/src
COPY apps/web apps/web
COPY packages/shared/src packages/shared/src
COPY packages/analytics/src packages/analytics/src
COPY packages/analytics/tsconfig.json packages/analytics/tsconfig.json
ENV VITE_DATA_SOURCE=api
RUN pnpm --filter @teampulse/api db:generate && pnpm build

FROM base AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=10000 TEAMPULSE_WEB_ROOT=/srv/teampulse
WORKDIR /app/apps/api
COPY --from=build --chown=node:node /app/node_modules /app/node_modules
COPY --from=build --chown=node:node /app/apps/api/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps/api/package.json ./package.json
COPY --from=build --chown=node:node /app/apps/api/dist ./dist
COPY --from=build --chown=node:node /app/apps/api/prisma ./prisma
COPY --from=build --chown=node:node /app/packages/analytics /app/packages/analytics
COPY --from=build --chown=node:node /app/packages/shared /app/packages/shared
COPY --from=build /app/apps/web/dist /srv/teampulse
COPY deploy/render-start.sh /app/render-start.sh
COPY deploy/render-import.cjs /app/render-import.cjs
USER node
EXPOSE 10000
CMD ["sh", "/app/render-start.sh"]
