# Electron in a container: docker build -t electron . && docker run -p 3215:3215 --env-file .env.local electron
# Settings come in when the container starts (env), nothing is baked into the image.

# 1. Build: the browser app (dist/client) and the server bundle (dist/server).
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# 2. Run: production dependencies and the build only, as a non-root user.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3215 HOST=0.0.0.0
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3215
CMD ["node", "dist/server/index.mjs"]
