# Setting Shoebox up on Norbix (for AI tools)

This file is written for an AI coding tool (Claude Code, Cursor, …) that sets
Shoebox up in **the user's own** Norbix project. A person can follow it too.

Everything Norbix needs is in `setup/norbix/`, one file per thing:

| Folder / file | What |
|---|---|
| `project.json` | brand colours, modules, the app's address, sign-up rules |
| `schemas/*.json` | the 4 collections: data schema, form, list columns, settings, a note |
| `taxonomies/expense-categories.json` | the categories the model picks from |
| `roles/*.json`, `roles/client.md` | the roles with their policies and a plain-words note |
| `templates/` | 5 email templates (MJML) and 1 push template; `templates.json` has subjects and tokens |
| `workflows/*.yaml` | 5 workflows; `${…}` are ids `apply.mjs` fills in |
| `triggers/README.md` | why there are no stand-alone triggers |
| `scheduler/invoice-summary.json` | the daily task |
| `integrations.md` | what to connect, what is optional, the sandbox default of each |

`apply.mjs` applies all of it with the `norbix` CLI. It reads first and only
changes what differs, so it is safe to run again; `--dry-run` changes nothing.
The ids it finds go to `setup/ids.local.json` and to the env file (git-ignored).

## Rules for the AI tool

- Use the project id the user gives you. Never use an id, bucket name or key
  from somewhere else (this repo holds none).
- **Stop and ask the user** before: creating test users (step 6), connecting
  anything that costs money (an AI model, SendGrid, an S3 bucket in their AWS
  account), and before running the demo files through the AI model (each file
  is one model call).
- Never ask for, print or commit a key. Keys go into Norbix Cloud by the user.
- The CLI and MCP tools set the project up. The app itself talks to Norbix only
  through the SDK (`@norbix.ai/ts`); do not add raw HTTP calls.

## Steps

### 1. Install and sign the CLI in

```bash
npm install
```

```bash
npm install -g @norbix.ai/cli
```

```bash
norbix login --profile <name> --project <pr_…> --region <region> --no-browser
```

Show the user the link it prints; they approve the sign-in in their browser.
Then check: `norbix ai context --profile <name> --project <pr_…> --region <region>`
names the project. (MCP: the tool `get_ai_context`.)

### 2. Settings

```bash
cp .env.example .env.local
```

Fill in `PROJECT_ID`, `NORBIX_CLI_PROFILE` and `NORBIX_REGION`. Leave `API_KEY`
empty for now (step 7).

### 3. Look first

```bash
npm run setup -- --dry-run
```

Tell the user what it would change. Nothing is changed yet.

### 4. Apply

Ask the user how the invoice files are stored (see `norbix/integrations.md`):

- their own S3 bucket, connected without a key:
  `npm run setup -- --bucket <bucket> --aws-profile <aws profile> [--aws-region us-east-1]`
  (needs the AWS CLI signed in to that account; it deploys a CloudFormation
  stack that creates a role only this Norbix integration may use);
- or a Files integration they connect in Norbix Cloud themselves (make it the
  default), then plain `npm run setup`.

Optional real email: `--sendgrid-from <sender address> --sendgrid-name "<name>"`
adds SendGrid with a placeholder key (the sandbox stays the default).

```bash
npm run setup
```

It prints each change and, at the end, what waits on the user. What it does,
and the MCP tool for each part if you prefer MCP:

| Step | CLI | MCP tool |
|---|---|---|
| modules | `norbix module enable <m> --yes` | `enable_email`, `enable_files`, … |
| brand, app address | `norbix project set-colors`, `norbix project admin-portal set-url` | `update_project_main_color`, `update_project_accent_color`, `update_project_admin_url` |
| sign-up | `norbix membership settings authorization set --invite-only true` | — |
| email / push / SMS sandbox | `norbix <m> integration save --provider Sandbox`, `… default` | `create_fake_email_integration`, … |
| file storage | `norbix integrations keyless-setup files aws`, `norbix files integration save` | `get_keyless_integration_setup`, `save_files_integration` |
| taxonomy | `norbix db taxonomy save`, `norbix db term create` | `save_database_taxonomy`, `save_database_taxonomy_term` |
| collections | `norbix db schema create / update / publish`; list columns with `norbix ai tool call update_database_schema_list_settings` | `save_database_schema`, `publish_database_schema`, `update_database_schema_list_settings` |
| roles, policies, identity | `norbix users policies create`, `norbix users roles create`, `norbix identities create` | `create_policy`, `create_role` |
| templates | `norbix email template create / update`, `norbix push template …` | `create_email_template`, `update_email_template`, `create_push_template` |
| workflows | `norbix code workflows validate / save / publish / enable` | `validate_code_workflow`, `save_code_workflow`, `publish_code_workflow`, `enable_code_workflow` |
| scheduled task | `norbix scheduler save workflow` | `save_scheduler_task` |

Check: run `npm run setup -- --dry-run` again; it must say "Nothing to change".

### 5. The AI model

The workflows "Invoice inbox" and "Bank statement" read files with an AI model.
Norbix does not save a workflow with an AI step while the project has no model,
so `npm run setup` reports them as waiting. Ask the user to add an LLM
integration with their own provider key (Cloud → AI → LLM integrations, make it
the default). Then:

```bash
npm run setup -- --only workflows,scheduler
```

### 6. Demo data (ask first)

```bash
npm run seed
```

adds Mia's clients list (14 made-up companies). **Ask the user** before the
test people: Mia (role Accountant) and the clients Marcus, Tom and Sarah, with
example addresses that deliver nowhere.

```bash
cp demo-logins.example demo-logins.local
```

Let the user choose the two passwords in `demo-logins.local` (git-ignored), then:

```bash
npm run seed -- --users
```

```bash
npm run setup -- --only workflows,scheduler
```

(the workflows send Mia's approvals to her user id, so they are made after her).

With the app running (`npm run dev`) and the user's OK for 16 model calls, the
demo piles go through the real reading:

```bash
npm run seed -- --files
```

### 7. The app's API key

The app's server calls Norbix as the project's Admin Portal service user. Ask
the user to create it in Norbix Cloud (Project settings → Admin portal → create
the service user, issue a key) and put the key in `.env.local` as `API_KEY`
themselves. With the CLI the user can do the same:
`norbix users register --service --name "Shoebox app" --role "Admin Portal Manager"`,
`norbix project admin-portal set-service-user <usr_…>`,
`norbix users api-keys issue <usr_…> --name "Shoebox app"` (the key is shown once).

### 8. Switches only Cloud has

- **Invitation email**: Cloud → Membership → Authorization → Invitation email
  on. Without it, a client Mia invites gets no email.

### 9. Run and check

```bash
npm run dev
```

Open http://localhost:3210 and sign in as Mia. Then:

```bash
node scripts/check-access.mjs
```

checks through the API that a client reaches only their own rows and files
(needs the test people).

## Back to a clean demo

```bash
npm run reset
```

empties every inbox (invoices, statements, their files, runs waiting for Mia);
`npm run reset -- all --refill` sends the demo piles again (16 model calls).
`npm run reset -- marcus` empties one client. Add `--dry-run` to see what would go.

## Change something

Edit the file in `setup/norbix`, then `npm run setup -- --dry-run` and
`npm run setup`. A schema change becomes a new published version; a workflow
change a new published version; a changed template is updated in place.
`apply.mjs` never deletes anything: remove a collection, workflow or template
in Cloud yourself.
