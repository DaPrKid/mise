# syntax=docker/dockerfile:1

FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:24-bookworm-slim AS runtime

# PUID/PGID default to Unraid's nobody:users and can be overridden at runtime.
ENV NODE_ENV=production \
    PORT=3000 \
    DATA_FILE=/data/db.json \
    DATA_DIR=/data \
    PUID=99 \
    PGID=100

WORKDIR /app

# gosu lets the entrypoint drop from root to PUID:PGID after fixing /data ownership.
RUN apt-get update \
    && apt-get install -y --no-install-recommends gosu \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /data \
    && chown 99:100 /data

COPY package.json package-lock.json ./
# onnxruntime ships binaries for every platform; keep only Linux x64 to shrink the image.
RUN npm ci --omit=dev --no-audit --no-fund \
    && npm cache clean --force \
    && rm -rf node_modules/onnxruntime-node/bin/napi-v6/win32 \
              node_modules/onnxruntime-node/bin/napi-v6/darwin \
              node_modules/onnxruntime-node/bin/napi-v6/linux/arm64

COPY --from=build /app/dist ./dist
COPY public ./public
COPY server ./server
COPY shared ./shared
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod 0755 /usr/local/bin/entrypoint.sh

LABEL org.opencontainers.image.source="https://github.com/DaPrKid/mise" \
      org.opencontainers.image.title="mise" \
      org.opencontainers.image.description="Your everyday cookbook: save recipes from anywhere, plan meals, cook step by step and build shopping lists."

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["node", "server/index.js"]
