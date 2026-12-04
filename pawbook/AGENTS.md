# Pawbook: instructions for AI tools

Start with [README.md](README.md), then [setup/README.md](setup/README.md): it
says, step by step, how to set Pawbook up in the user's Norbix project with the
Norbix CLI or MCP, and where to stop and ask the user (keys, paid providers,
test users).

- Everything Norbix needs is in `setup/norbix/` (one file per collection, role,
  template, workflow, task). Change those files, then run `npm run setup` again.
- App code reaches Norbix only through the SDK (`@norbix.ai/ts`), never raw HTTP.
- Never write the user's project id, keys or bucket names into a committed file:
  they live in `.env.local` (git-ignored).
- Checks before you say "done": `npm run lint`, `npm run format:check`,
  `npm run typecheck`, `npm test`, `npm run test:e2e`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
