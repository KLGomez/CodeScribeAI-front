# Stage 1: Build
FROM node:24-alpine AS builder

WORKDIR /app

ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL
ARG VITE_GITHUB_OAUTH_URL=""
ENV VITE_GITHUB_OAUTH_URL=$VITE_GITHUB_OAUTH_URL
ARG VITE_APP_URL=""
ENV VITE_APP_URL=$VITE_APP_URL
ARG VITE_NOTION_ENABLED="false"
ENV VITE_NOTION_ENABLED=$VITE_NOTION_ENABLED
ARG REQUIRE_PROD_URLS="false"

RUN if [ "$REQUIRE_PROD_URLS" = "true" ]; then \
      if [ -z "$VITE_API_URL" ] || echo "$VITE_API_URL" | grep -qi "localhost"; then \
        echo "ERROR: REQUIRE_PROD_URLS=true requires a valid, non-localhost VITE_API_URL" >&2; \
        exit 1; \
      fi; \
      if [ -z "$VITE_APP_URL" ] || echo "$VITE_APP_URL" | grep -qi "localhost"; then \
        echo "ERROR: REQUIRE_PROD_URLS=true requires a valid, non-localhost VITE_APP_URL" >&2; \
        exit 1; \
      fi; \
    fi

COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --maxsockets=8 --fetch-retries=3

COPY . .
RUN npm run build

# Stage 2: Production Nginx Unprivileged Server
FROM nginxinc/nginx-unprivileged:alpine

ENV API_ORIGIN=""

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx-security-headers.conf /etc/nginx/security-headers.conf
COPY nginx.conf.template /etc/nginx/templates/default.conf.template

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:8080/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
