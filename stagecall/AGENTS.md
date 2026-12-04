# Stagecall: for AI tools

Start with [README.md](README.md), then [setup/README.md](setup/README.md): it
sets this app up in the user's own Norbix project, step by step, and says where
to stop and ask the user (test users, keys, anything that costs money).

- Norbix setup lives in `setup/norbix` (one file per collection, role, template,
  workflow, webhook and scheduled task); `npm run setup` applies it, `--dry-run` first.
- The app reaches Norbix only through the SDK (`@norbix.ai/ts`,
  `@norbix.ai/react-redux`); the `norbix` CLI is for the setup scripts only.
- Never commit ids, keys or `*.local` files (`setup/ids.local.json`, `.env.local`,
  `demo-logins.local`).
- Checks: `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`,
  `npm run test:e2e`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
