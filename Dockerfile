# Multi-stage build for the SvelteKit static frontend.
# Stage 1 builds the static site; stage 2 serves it with nginx and
# reverse-proxies /api to the api container (same-origin, no CORS).

# Base images are pinned by tag plus sha256 digest, and each is declared once
# here so a bump touches one line. Renovate keeps the digests current.
ARG NODE_IMAGE=node:22-bookworm-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e
ARG NGINX_IMAGE=nginx:1.31-alpine@sha256:25a0ee122bb000ec1286aa01f6dd34c8e01fb1a2c730e723398c513093cdc2c8

FROM ${NODE_IMAGE} AS build

WORKDIR /app

# API base is baked at build time (src/lib/api/client.ts reads
# import.meta.env.VITE_API_BASE_URL). Same-origin /api by default.
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM ${NGINX_IMAGE} AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build /usr/share/nginx/html

EXPOSE 80
