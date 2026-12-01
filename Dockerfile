# =================================================================
# LEARNOVA Backend Production Dockerfile for Google Cloud Run (Root context)
# =================================================================

FROM node:22-alpine AS builder

WORKDIR /usr/src/app

COPY server/package*.json ./
RUN npm ci

COPY server/tsconfig.json ./
COPY server/src/ ./src/

RUN npm run build
RUN npm prune --production

FROM node:22-alpine AS runner

WORKDIR /usr/src/app

RUN apk add --no-cache dumb-init curl

ENV NODE_ENV=production
ENV PORT=8080

USER node

COPY --chown=node:node --from=builder /usr/src/app/package*.json ./
COPY --chown=node:node --from=builder /usr/src/app/node_modules ./node_modules
COPY --chown=node:node --from=builder /usr/src/app/dist ./dist

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:${PORT:-8080}/health || exit 1

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/server.js"]
