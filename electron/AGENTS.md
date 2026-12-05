# Electron: for AI tools

Start with [README.md](README.md), then [setup/README.md](setup/README.md): it
sets this shop up in the user's own Norbix project, step by step, and says where
to stop and ask the user (test users, payment provider keys, anything that costs
money).

- Norbix setup lives in `setup/norbix` (one file per collection, taxonomy, role,
  email template, workflow and scheduled task); `npm run setup` applies it,
  `--dry-run` first.
- The shop's server (`server/`) reaches Norbix only through the SDK
  (`@norbix.ai/ts`) with the API key of the service user "Electron web shop";
  the browser talks only to that server. The `norbix` CLI is for the setup
  scripts only.
- Prices, discounts and stock are checked on the server
  (`src/domain/pricing.ts` runs on both sides).
- Never commit ids, keys or `*.local` files (`setup/ids.local.json`,
  `.env.local`, `demo-logins.local`). Never print `API_KEY`.
- Checks: `npm run lint`, `npm run format:check`, `npm run typecheck`,
  `npm test`, `npm run build`, `docker build .`
