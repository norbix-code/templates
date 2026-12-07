# The image of the nightly reset job of one demo app.
#
# The app's own image holds only the built server, not its setup/ folder, so
# `npm run reset` cannot run there. This image is the app's source with all
# its dependencies and the Norbix CLI (some apps' setup scripts call it).
# It is built with the app's folder as the context, by the workflow
# .github/workflows/demo-deploy.yml:
#
#   docker buildx build -f .github/demos/reset.Dockerfile <name>
#
# reset.Dockerfile.dockerignore (beside this file) replaces the app's own
# .dockerignore for this build, because that one leaves setup/ out.
# Settings come in when the job starts (the same Secret as the app); nothing
# secret is in the image.

# The app's source alone, for a leak scan before a push (a deploy from a
# laptop builds --target source and scans it): the only part that could hold a
# private file. The rest is the public Node image and public npm packages.
FROM scratch AS source
COPY . /app
CMD ["/nothing"]

FROM node:22-alpine
ARG NORBIX_CLI_VERSION=latest
RUN npm install -g --no-audit --no-fund "@norbix.ai/cli@${NORBIX_CLI_VERSION}" && npm cache clean --force
# The scripts may write beside themselves (setup/.state.json) and the CLI keeps
# its files in HOME, so everything under /app belongs to the user that runs it.
RUN mkdir /app && chown node:node /app
WORKDIR /app
USER 1000
ENV HOME=/home/node NODE_ENV=production
COPY --chown=node:node package.json package-lock.json* ./
# All dependencies, the development ones too: some apps' setup scripts import them.
RUN (npm ci --include=dev --no-audit --no-fund || npm install --include=dev --no-audit --no-fund) && npm cache clean --force
COPY --chown=node:node . .
CMD ["npm", "run", "reset", "--", "--demo"]
