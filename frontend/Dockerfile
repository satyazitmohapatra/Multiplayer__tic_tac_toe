# ─── Stage 1: Build Frontend Bundle ───────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Copy shared engine package so @tictactoe/shared resolves during build
COPY shared/package*.json ./shared/
COPY shared/ ./shared/

# Install frontend dependencies
COPY frontend/package*.json ./frontend/
WORKDIR /app/frontend
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# Copy frontend source and build production assets
COPY frontend/ ./

ARG VITE_SOCKET_URL=
ENV VITE_SOCKET_URL=$VITE_SOCKET_URL

RUN npm run build

# ─── Stage 2: Serve SPA with Nginx ────────────────────────────────────────────
FROM nginx:1.27-alpine AS runner

# Replace default Nginx configuration with SPA fallback config
RUN rm -f /etc/nginx/conf.d/default.conf
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

# Copy Vite production output
COPY --from=builder /app/frontend/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
