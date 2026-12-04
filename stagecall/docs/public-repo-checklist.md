# Before this folder becomes a public repository

Nothing here is published yet.

## Done

- No project, account, user, integration or bucket ids and no keys in the
  committed files: they live in the git-ignored `.env` / `.env.local`,
  `setup/ids.local.json` and `demo-logins.local`.
- One setup command for a fresh project: `npm run setup` (`setup/apply.mjs`,
  idempotent, `--dry-run`), with `setup/README.md` for AI tools.
- Demo data and test users: `npm run seed` (`--users` only after the user
  agreed), `npm run reset`.
- Docker: `Dockerfile` (standalone, non-root), `docker-compose.yml`.
- LICENSE (MIT) and the starter's `NOTICE`.

## Before publishing

- Check `git log` / `git grep` once more for ids and keys
  (`pr_`, `acc_`, `usr_`, `int_`, `whd_`, `sch_`, `tsk_`, bucket names).
- The README's clone URL (`github.com/norbix-code/stagecall`) must exist.
- CI: the starter's workflow (lint, typecheck, test, build, audit) applies as it is.
