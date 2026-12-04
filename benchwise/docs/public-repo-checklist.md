# Before this folder becomes a public repository

Nothing here is published yet.

## Done

- No project ids, bucket names, account ids or keys in committed files: they
  live in `.env.local`, `demo-logins.local`, `hannah-ai.local` and
  `demo-state.local.md`, all git-ignored.
- One setup command for a fresh project: `npm run setup` (`setup/apply.mjs`)
  applies `setup/norbix/`; `--dry-run` shows what it would do.
- README for strangers in the shared order; `setup/README.md` for AI tools;
  `docs/how-to-use.md`, `docs/how-it-works.md`.
- LICENSE (MIT) and NOTICE kept from the starter.
- Dockerfile and docker-compose.yml.

## Check before publishing

- `git log -p` shows no key, password or owner id (the repo has one commit).
- The screenshots in `screenshots/` are git-ignored; the README points to
  them. Commit the ones the README shows, or link them from elsewhere.
- The repository address in the README prompt (`norbix-code/benchwise`).
- `setup/apply.mjs` was run against a project that already had everything
  (it updated by name). Run it once on an empty project before publishing.
