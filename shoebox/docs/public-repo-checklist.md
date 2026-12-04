# Before this repository is made public

Nothing here is published yet.

## Done (2026-12-02)

- No project ids, bucket names or keys in committed files: `setup/apply.mjs`
  writes the ids of a project to `setup/ids.local.json` and the env file (both
  git-ignored); the policies use `{account}:{project}` placeholders and the
  workflows `${…}` placeholders.
- The shared documentation and setup pattern: `setup/` (definition files,
  `npm run setup`, `npm run seed`, `npm run reset`), `docs/how-to-use.md`,
  `docs/how-it-works.md`, Dockerfile, docker-compose.yml, AGENTS.md, README in
  the shared order.
- `LICENSE` (MIT, UAB Isidos, as the starter's `NOTICE` says).

## Still to decide or do

| What | Why |
| --- | --- |
| The repo name | the README's clone prompt says `norbix-code/shoebox` |
| `demo-files/edge/big scan.pdf` (11 MB) | git-ignored; make one with `mkfile -n 11m "demo-files/edge/big scan.pdf"` to try the size check |
| CI | the starter's workflow (lint, typecheck, test, build, Docker image) applies as it is; check it runs on the new versions |
| The Xero account codes | `src/features/inbox/export/exportRows.ts` uses Xero's default chart; the README says so |
| The starter's own pages (Profile, Security, Preferences) | still reachable by address, not in the menu; keep or remove |
