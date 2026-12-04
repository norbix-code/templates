# Before this repository is made public

Nothing here is published yet.

## Done (2026-12-02)

- No project ids, keys or bucket names in committed files: the scripts read
  `.env.local`, the ids `npm run setup` made are kept in `setup/.state.json`
  (git-ignored), the policies use `{account}:{project}` placeholders and the
  workflows `${…}` placeholders.
- One setup command for a fresh project: `npm run setup` (with `--dry-run`),
  documented for AI tools in `setup/README.md`.
- Test users only on request: `npm run seed -- --with-users`.
- A `LICENSE` file (MIT, UAB Isidos), as in the other examples.
- Secrets stay out of git: `.env.local`, `demo-logins.local` and
  `setup/.state.json` are git-ignored; `.env.example` and
  `demo-logins.example` show the keys.

## Still to decide or do

| What | Why |
| --- | --- |
| The repository address | the README points at `github.com/norbix-code/pawbook` |
| Screenshots | `screenshots/` holds the demo's screens (made-up data); the offer table shows Norbix campaign ids of the demo project |
| CI | the starter's workflow (lint, typecheck, test, build, audit) applies as it is; check it runs on the new versions |
| The starter's own pages (Profile, Security, Preferences) | still reachable by address, not in the menu; keep or remove |
