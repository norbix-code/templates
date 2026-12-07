# Set Restora up in a Norbix project (for AI tools)

You are an AI tool setting this repo up in the user's own Norbix project.
Follow the steps in order. After each step, check what it says. Stop and ask
the user where it says **Ask**. Never put a key, a password or the user's ids
into a committed file; they go into Norbix or into the git-ignored
`.env.local`.

Every command takes `--project <pr_…>` (the setup scripts read `PROJECT_ID`
from `.env.local`). Add `--region <region>` when the project is not in the
default region, and `--profile <name>` if the user keeps several CLI profiles
(the scripts read `NORBIX_REGION` and `NORBIX_PROFILE`). Through the Norbix MCP
server the same work is done by the tools named in each step.

## 0. What is in `setup/`

| Path | What it is |
| --- | --- |
| `norbix/project.json` | brand colours, modules to turn on, the app's address |
| `norbix/schemas/*.json` | one collection each: data schema, form, list columns, settings (record owner) |
| `norbix/roles/*.json` | the roles Owner, Mechanic and Board automations, each with its policy and a plain-words note |
| `norbix/marketplace/web-search.json` | the web search connection and its function |
| `norbix/workflows/find-part-offers.yaml` | the workflow (and its trigger), each step explained at the top |
| `norbix/integrations.md` | what to connect, what is optional, what costs money |
| `apply.mjs` | `npm run setup`: applies all of the above, idempotent, `--dry-run` |
| `seed.mjs` | `npm run seed`: the demo board; `--with-test-users` for the test logins |
| `reset.mjs` | `npm run reset`: back to a clean demo board |
| `plan/` | Ray's conversation and the plan the seed writes |

No taxonomies, email templates or scheduled tasks: the story needs none. The
only trigger is the workflow's own start event (in the YAML).

## 1. Sign in and point the repo at the project

```bash
norbix login --project <pr_…> --no-browser --json
```

Show the user the sign-in link it prints and wait for their approval
(`norbix login --wait --project <pr_…>`). Then:

```bash
cp .env.example .env.local
```

and set `PROJECT_ID=<pr_…>` in `.env.local` (and `NORBIX_REGION` if needed).
Check: `norbix whoami --project <pr_…> --json` shows `auth` as a session.
MCP: the server is already bound to the project; `get_ai_context` lists it.

## 2. Preview, then apply

```bash
npm install
```

```bash
npm run setup -- --dry-run
```

It prints every collection, policy, role, service user, connection and
workflow it would create or update, and changes nothing. Show the user the
list. Then:

```bash
npm run setup -- --issue-key
```

`--issue-key` makes an API key for the app's service user "Restora web app"
and writes it to `.env.local` as `API_KEY` without printing it. Without it,
setup lists `API_KEY` under "Still to do".

What it does, with the MCP tool that does the same:

| Step | CLI (inside `apply.mjs`) | MCP tool |
| --- | --- | --- |
| brand colours | `project set-colors` | `update_project_main_color`, `update_project_accent_color` |
| modules | `module enable files|code|scheduler|logs|email|sms|push` | `enable_files`, `enable_code`, `enable_scheduler`, `enable_logging`, `enable_email`, `enable_sms`, `enable_push` |
| app address | `project admin-portal set-url` | `update_project_admin_url` |
| collections | `db schema create|update|publish`, `db schema settings set`, `db schema list-settings set` | `save_database_schema`, `publish_database_schema`, `update_database_schema_settings`, `update_database_schema_list_settings` |
| policies, roles | `users policies create|update`, `users roles create|update` | `create_policy`, `update_policy`, `create_role`, `update_role_policies` |
| service users | `users register --service`, `project admin-portal set-service-user`, `users api-keys issue` | `assign_admin_portal_service_user` |
| web search | `code marketplace connections enable|validate`, `code marketplace functions add` | `save_marketplace_integration`, `test_marketplace_integration`, `save_marketplace_function` |
| workflow + trigger | `code workflows save|publish` | `save_code_workflow`, `publish_code_workflow` |

Check: run `npm run setup -- --dry-run` again; everything says `unchanged`
(the colours and the app address are always written again).

## 3. Integrations: ask before each

Read `norbix/integrations.md`. setup's "Still to do" names what is missing.

- **Files** (card photos). **Ask** before you create a bucket or a role in the
  user's cloud account. Without it everything works except photos.
- **AI model**. **Ask** the user to add their own key (Cloud or the command in
  `integrations.md`); it costs money per call. Never ask for the key in chat.
  Then run `npm run setup` again: it creates the workflow.
- **Web search**. Works without a key. **Ask** whether they have an Exa key or
  want another search.

## 4. Demo data

```bash
npm run seed
```

writes the demo board: 1 car, 6 part-group columns, 60 cards, through the
Norbix AI tools (`insert_record`, `insert_many_records`, `find_records`,
`change_record_responsibility`; see `plan/conversation.md`).

**Ask** before you create test users. With the user's yes:

```bash
npm run seed -- --with-test-users
```

creates Ray (Owner) and three mechanics (example.com addresses, random
passwords in the git-ignored `demo-logins.local`) and gives each mechanic
their cards. Run it before or instead of a plain `npm run seed`; without test
users the mechanics' cards have no mechanic.

`npm run reset` empties the board and writes it again (no AI call);
`--halfway` marks the first jobs done; `--search "front grille"` also starts
one AI search (one web search, one model call).

## 5. Run and check

```bash
npm run dev
```

Open <http://localhost:3213>, sign in as Ray (`demo-logins.local`).

```bash
node scripts/check-access.mjs
```

checks through the API that each mechanic sees only their own cards (needs
the test users). Then tell the user what to try: `docs/how-to-use.md`.

## 6. Deploy

`Dockerfile` (Next.js standalone, non-root) and `docker-compose.yml`. The
container reads `PROJECT_ID`, `API_KEY`, `FILES_INTEGRATION_ID`,
`OWNER_ROLE_ID`, `MECHANIC_ROLE_ID` at run time. After deploying, set
`APP_URL=<the real address>` in `.env.local` and run `npm run setup` (it saves
the app address in Norbix), and add the address to the bucket's CORS.

## 7. Only for a hosted live demo

Skip this for your own project. A public demo of this app (like
restora.norbix.io) also needs: `npm run seed -- --demo-users` (two shared
logins, random emails, written to the git-ignored `demo-deploy.env.local`), an
API key for the service user "Demo reset" in `DEMO_RESET_API_KEY`, the demo's
address in `EXTRA_ORIGINS` and the bucket's CORS, `npm run test:demo-access`,
and the server started with `DEMO_MODE=true`. Every step:
`../docs/demo-mode.md`.

## Stop and ask the user

- before creating anything in their cloud account (bucket, role);
- for any key (AI model, Exa): they add it, not you, and never in chat;
- before creating test users;
- before deleting anything other than the demo board (`npm run reset` deletes
  only cars, part groups, cards, offers and card photos).
