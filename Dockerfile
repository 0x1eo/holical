# syntax=docker/dockerfile:1

# ---------- Build the Vue client ----------
FROM node:22-alpine AS client
WORKDIR /client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# ---------- Build the Express/TS server ----------
FROM node:22-alpine AS server
WORKDIR /server
COPY server/package*.json ./
RUN npm ci
COPY server/ ./
RUN npm run build

# ---------- Runtime ----------
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app/server

# Production dependencies only.
COPY server/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Compiled server (includes db/schema.sql) and built SPA.
COPY --from=server /server/dist ./dist
COPY --from=client /client/dist /app/client/dist

COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 3000
ENTRYPOINT ["/entrypoint.sh"]
