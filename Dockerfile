# ========================================================
# Wi-Fi Captive Portal Frontend - Production Dockerfile
# Multi-stage build: Node.js 20 build -> Nginx Alpine serve
# ========================================================

# Stage 1: Build React static assets
FROM node:20-alpine AS builder
WORKDIR /app

# Cache dependencies
COPY package*.json ./
RUN npm ci

# Copy source and build
COPY . .
ENV VITE_API_BASE_URL=/api
RUN npm run build

# Stage 2: Minimal Production Web Server
FROM nginx:1.27-alpine

RUN rm -rf /usr/share/nginx/html/*

# Copy build artifacts and nginx template
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf.template

# DEPLOYMENT_SITE: "DC" | "DR" | "unknown" — set at docker run time via -e
ENV DEPLOYMENT_SITE=unknown

# Expose HTTP port
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://localhost/ || exit 1

# Only substitute $DEPLOYMENT_SITE — leave all other nginx $variables untouched
CMD ["/bin/sh", "-c", "envsubst '$DEPLOYMENT_SITE' < /etc/nginx/conf.d/default.conf.template > /etc/nginx/conf.d/default.conf && nginx -g 'daemon off;'"]

