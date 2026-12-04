# For AI tools

Start with [README.md](README.md), then [setup/README.md](setup/README.md): it
says, step by step, how to set this project up in a Norbix project (CLI
commands, MCP tools, what to ask the user).

- The Norbix side lives in `setup/norbix/` as files; change them and run
  `npm run setup` again. Do not make one-off changes in Norbix Cloud that the
  files do not hold.
- Ask the user before creating test users, connecting anything that costs
  money, or sending the demo CVs (one AI model call each).
- Never write a key, a password or the user's ids into a committed file:
  they go into `.env.local` or `demo-logins.local` (both git-ignored).
- Checks before you say you are done: `npm run lint`, `npm run format:check`,
  `npm run typecheck`, `npm test`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
