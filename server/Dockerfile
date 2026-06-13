# EcoTank server (spec §2.1 — Fly.io single small VM). Multi-stage: build the
# bundle, then run a slim runtime image. The Anthropic key is a Fly secret, never
# baked into the image.
FROM node:20-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci
COPY shared shared
COPY server server
RUN npm run build --workspace shared && npm run build --workspace server

FROM node:20-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
# Production deps only (the server bundle externalises npm deps).
COPY package.json package-lock.json ./
COPY server/package.json server/
RUN npm ci --omit=dev --workspace server --include-workspace-root=false || npm ci --omit=dev
COPY --from=build /app/server/dist server/dist
COPY --from=build /app/server/drizzle server/drizzle
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://localhost:'+(process.env.PORT||8787)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/dist/index.js"]
