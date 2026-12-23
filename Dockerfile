FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY package.json ./
COPY server/package.json server/package-lock.json ./server/
RUN npm ci --prefix server --include=dev --no-audit --no-fund

COPY server/tsconfig.json ./server/
COPY server/src/ ./server/src/
COPY src/game/puzzleGenerator.ts src/game/types.ts ./src/game/
COPY shared/privacy-policy.ts ./shared/
RUN npm --prefix server run build \
    && npm prune --prefix server --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/server/package.json ./
COPY --from=build /app/server/node_modules/ ./node_modules/
COPY --from=build /app/server/dist/ ./dist/

USER node
CMD ["node", "dist/server/src/server.js"]
