FROM node:22-slim

WORKDIR /app
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY packages ./packages
COPY server ./server
COPY web ./web
COPY fixtures ./fixtures
COPY docs/LIMITS.md ./docs/LIMITS.md

RUN npx vite build --config web/vite.config.mjs

ENV CARLY_BIND_HOST=::
ENV CARLY_WEB_DIST_DIR=/app/web/dist
ENV CARLY_DATA_DIR=/app/data

EXPOSE 4000
CMD ["node", "server/index.mjs"]
