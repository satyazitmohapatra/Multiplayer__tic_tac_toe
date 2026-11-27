# Stage 1: Builder
FROM node:20-alpine AS builder

WORKDIR /app

# Copy shared engine source and backend package manifests
COPY shared ./shared
COPY backend/package*.json ./backend/

WORKDIR /app/backend
RUN npm install

# Copy backend TypeScript configuration and source
COPY backend/tsconfig.json ./
COPY backend/src ./src

# Compile TypeScript (outputs compiled backend + shared CommonJS modules into dist/)
RUN npm run build && npm prune --omit=dev

# Stage 2: Runner
FROM node:20-alpine AS runner

WORKDIR /app/backend

ENV NODE_ENV=production
ENV PORT=3001

# Copy shared source and compiled artifacts with production dependencies
COPY --from=builder /app/shared /app/shared
COPY --from=builder /app/backend/dist ./dist
COPY --from=builder /app/backend/node_modules ./node_modules
COPY --from=builder /app/backend/package.json ./package.json

EXPOSE 3001

CMD ["node", "dist/index.js"]
