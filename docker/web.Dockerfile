# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@11.5.1 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS dev
ENV NODE_ENV=development
ENV VITE_HOST=0.0.0.0
ENV VITE_PORT=5173
ENV VITE_USE_POLLING=1
ENV CHOKIDAR_USEPOLLING=true
ENV CHOKIDAR_INTERVAL=300

COPY --from=deps /app/node_modules ./node_modules
COPY package.json pnpm-workspace.yaml tsconfig.json vite.config.ts components.json ./
COPY shared ./shared
COPY web ./web
COPY --chmod=755 docker/99-print-urls.sh /usr/local/bin/print-urls.sh

EXPOSE 5173

HEALTHCHECK --interval=10s --timeout=5s --start-period=15s --retries=5 \
  CMD wget -qO- http://127.0.0.1:5173/ >/dev/null 2>&1 || exit 1

CMD ["/bin/sh", "-c", "/usr/local/bin/print-urls.sh && exec pnpm dev:web"]

FROM deps AS builder
COPY tsconfig.json vite.config.ts components.json ./
COPY shared ./shared
COPY web ./web

ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

RUN pnpm build

FROM nginx:1.30.8-alpine AS runner
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/api-proxy.conf /etc/nginx/snippets/api-proxy.conf
COPY --chmod=755 docker/99-print-urls.sh /docker-entrypoint.d/99-print-urls.sh
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/api/v1/health >/dev/null 2>&1 || exit 1
