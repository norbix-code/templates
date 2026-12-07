# syntax=docker/dockerfile:1.7
#
# The Benchwise image (Next.js standalone). You host it on any container platform.
#
# One container serves BOTH the React UI and the server route handlers
# (app/api/*) from one Node process — no separate static server.
# Built from Next's `output: 'standalone'`.
#
# Configuration is RUNTIME (read by the Node server), not baked into the
# bundle. Pass it at `docker run` / in your orchestrator:
#   PROJECT_ID     — required. The Norbix project (pr_…).
#   API_KEY        — required. The API key of the service user "Benchwise server"
#                    (server-only; never shipped to the browser). `npm run setup` makes it.
#   FILES_INTEGRATION_ID, TRIAGE_WORKFLOW_ID, HR_ROLE_ID, LEAD_ROLE_ID
#                  — the ids `npm run setup` writes into .env.local
#   ENV            — optional project environment (staging/test); unset = PROD
#   HUB_BASE_URL   — optional, default https://hub.norbix.ai
#   API_BASE_URL   — optional, default https://api.norbix.ai
#
# Without PROJECT_ID or API_KEY the portal starts and shows a setup page that
# names the missing variable.
#
#   docker build -t benchwise .
#   docker run -p 3214:3000 --env-file .env.local benchwise
#   (listens on PORT, default 3000; health check: GET /api/health)
#   (or: docker compose up --build)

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
