# syntax=docker/dockerfile:1.7
#
# Restora's production image (Next.js standalone, non-root). One container
# serves the React UI and the server routes (app/api/*) from one Node process.
#
# Configuration is read at RUN time, not baked into the image:
#   PROJECT_ID            required. Your Norbix project (pr_…)
#   API_KEY               required. The key of the service user "Restora web app"
#   FILES_INTEGRATION_ID  the storage of the card photos (int_…)
#   OWNER_ROLE_ID         the role "Owner" (whole board)
#   MECHANIC_ROLE_ID      the role "Mechanic"
#   ENV, HUB_BASE_URL, API_BASE_URL   optional (defaults: PROD, norbix.ai)
#   DEMO_*                the hosted live demo only (docs/demo-mode.md)
# npm run setup writes all of them into .env.local.
#
#   docker build -t restora .
#   docker run -p 3213:3000 --env-file .env.local restora
#   (listens on PORT, default 3000; health check: GET /api/health)
# or: docker compose up

ARG NODE_VERSION=22

# ─────────────────────────────────────────────────────────────────
# 1) Dependencies
# ─────────────────────────────────────────────────────────────────
FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN --mount=type=cache,target=/root/.npm \
    (npm ci --prefer-offline || npm install)

# ─────────────────────────────────────────────────────────────────
# 2) Build (produces .next/standalone)
# ─────────────────────────────────────────────────────────────────
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NEXT_OUTPUT=standalone
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ─────────────────────────────────────────────────────────────────
# 3) Runtime — minimal standalone server
# ─────────────────────────────────────────────────────────────────
FROM node:${NODE_VERSION}-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0

# Non-root.
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001

# Standalone bundle + static assets + public dir.
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/public ./public

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null --spider "http://127.0.0.1:${PORT}/api/health" || exit 1
