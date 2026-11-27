# Stage 1: Build @tictactoe/shared and React/Vite frontend
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies and build shared package first for layer caching
COPY shared/package*.json ./shared/
WORKDIR /app/shared
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY shared/ ./
RUN npm run build

# Install frontend dependencies and build production static bundle
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY frontend/ ./
RUN npm run build

# Stage 2: Serve static frontend and reverse proxy with Nginx
FROM nginx:alpine

# Remove default Nginx site config and welcome HTML
RUN rm -rf /etc/nginx/conf.d/default.conf /usr/share/nginx/html/*

# Copy reverse proxy configuration
COPY nginx/nginx.conf /etc/nginx/nginx.conf

# Copy Vite production build output
COPY --from=builder /app/frontend/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
