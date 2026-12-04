# Setting Benchwise up in a Norbix project (for AI tools)

You are an AI tool. The user wants Benchwise running on **their own** Norbix
project. Follow these steps in order. After each step, check what it says to
check. Stop and ask the user where it says **Ask**. Never put a key, a password
or the user's ids into a file of this repo; they go into `.env.local`
(git-ignored) or into Norbix Cloud, typed by the user.

Everything Norbix needs is in `setup/norbix/`, one file per thing:

| Folder | What | Applied by |
| --- | --- | --- |
| `project.json` | brand colours, modules | `npm run setup` |
| `schemas/` | the four collections: data schema, form, list columns, settings | `npm run setup` |
| `roles/` | five roles, each with its policy (permissions) and a plain-words note; two have a service user | `npm run setup` |
| `templates/` | four email templates (MJML with Norbix tokens) and `templates.json` (names, subjects) | `npm run setup` |
| `workflows/` | three workflows as YAML, each step with an `about:` line; sandbox code in `workflows/code/` | `npm run setup` |
| `scheduler/` | the hourly reminder task | `npm run setup` |
| `integrations.md` | what to connect (email, files, AI model) and what is optional | the user, in Norbix Cloud |

## 1. Check the tools

```bash
node --version
```

Node 22.12 or newer.

```bash
norbix --version
```

If missing: `npm install -g @norbix.ai/cli`.

## 2. Sign in to the user's project

Ask the user for the project id (`pr_…`) and its region (Norbix Cloud → the
project → Settings), unless they gave them. Then:

```bash
norbix login --project <project id> --region <region> --no-browser --json
```

Show the user the sign-in link it prints (first line of your reply) and wait:

```bash
norbix login --wait --project <project id> --region <region> --json
```

Repeat the wait while it answers `AUTHORIZATION_PENDING`. If the code expires,
ask before making a new one.

**Check:** `norbix whoami --project <project id> --region <region>` names the project.

The MCP way: if the user connected you to Norbix over MCP (Project →
Integrations → Connect your AI), you may read with the tools
(`get_ai_context`, `get_database_schemas`, …); this setup still uses the CLI
because `setup/apply.mjs` calls it.

## 3. Write `.env.local`

```bash
cp .env.example .env.local
```

Fill in `PROJECT_ID` and `NORBIX_REGION` (and `NORBIX_CLI_PROFILE` if the user
signs in with a named profile). Leave the rest empty: step 5 fills them.

## 4. Connect the integrations

Read `setup/norbix/integrations.md` to the user in short. **Ask** before
anything that costs money or needs their cloud account or key:

- **Files** (required for CVs): they need a storage place in their own cloud.
  Offer the keyless S3 way described there; do it only if they say yes and
  their AWS CLI is signed in to the account they choose.
- **AI model** (required for the triage): the user adds the key in Norbix
  Cloud themselves. Do not ask for the key in the chat.
- **Email**: the sandbox "Test Me" is there already; it is enough to try it.

**Check:** `norbix files integrations --project … --region …` and
`norbix ai llms --project … --region …` list them.

## 5. Apply the project definition

```bash
npm install
```

```bash
npm run setup -- --dry-run
```

Show the user the list it prints (what it would create or change). Then:

```bash
npm run setup
```

It is safe to run again: it finds everything by name and updates it. It turns
on the modules, sets the brand colours and the portal address (`APP_URL`,
default `http://localhost:3214`), creates the collections, policies and roles,
the service users "Triage automation" and "Benchwise server", the email
templates, the workflows (the triage only once an AI model is connected), the
Scheduler task, and writes `FILES_INTEGRATION_ID`, `TRIAGE_WORKFLOW_ID`,
`HR_ROLE_ID`, `LEAD_ROLE_ID` and the app server's `API_KEY` into `.env.local`
(the key is not printed).

The same with MCP tools, if you work without the CLI: `save_database_schema` +
`publish_database_schema` + `update_database_schema_list_settings`,
`create_policy` / `update_policy`, `create_role` / `update_role_policies`,
`create_email_template` / `update_email_template`, `validate_code_workflow` +
`save_code_workflow` + `publish_code_workflow` + `enable_code_workflow`,
`save_scheduler_task` (type `WorkflowCall`), `update_project_main_color` /
`update_project_accent_color`, `update_project_admin_url`.

**Check:** the last line says `Done.`; `npm run setup -- --dry-run` again lists
only updates, no creates.

## 6. Demo data

**Ask** the user: "Shall I create four test logins (Hannah from HR and three
project leads, made-up people at example.com)? The password goes into
`demo-logins.local`, which git ignores." Only if they say yes:

```bash
npm run seed -- --with-users
```

Without users:

```bash
npm run seed
```

adds the four made-up upcoming projects. To fill the candidate list, start the
app (step 7) and **ask** before this, because every CV is one AI model call
(30 in all):

```bash
npm run seed -- --cvs
```

## 7. Run it

```bash
npm run dev
```

Open <http://localhost:3214/careers> (public) and <http://localhost:3214>
(sign in as Hannah or a lead). In a container: `docker compose up --build`.

## 8. Tell the user how to use it

Point them to `docs/how-to-use.md`, and say where the logins are
(`demo-logins.local`). If anything was skipped (no AI model, no storage), say
what and how to add it (`integrations.md`), then `npm run setup` again.

## When something fails

- Every CLI error names the call; read its `message` and `hint`.
- `CM-ERRORS-MEMBERSHIP-039` = the signed-in user lacks a permission: tell
  the user which one.
- `CM-ERRORS-WORKFLOWS-026` on the triage = no AI model integration yet.
- To start over with the data only: `npm run reset`.
