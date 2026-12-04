# Setting Stagecall up on Norbix (for AI tools)

This file is written for an AI coding tool (Claude Code, Cursor, …) that sets
Stagecall up in **the user's own** Norbix project. A person can follow it too.

Everything Norbix needs is in `setup/norbix/`, one file per thing:

| Folder / file | What |
| --- | --- |
| `project.json` | brand colours, modules, the app's address, sign-up rules |
| `schemas/*.json` | the 6 collections (rooms, slots, speakers, talks, attendees, tickets): data schema, form, list columns, own-record settings, a note |
| `roles/*.json` | Organiser, Speaker, Attendee and the workflows' role, each with its policy and a plain-words note |
| `templates/` | 4 email templates (MJML); `templates.json` has their names, subjects and the values each one reads |
| `workflows/*.yaml` | 6 workflows, each with a plain-words header; `${…}` are ids `apply.mjs` fills in |
| `webhooks/volunteers-chat.json` | the webhook destination each sale goes to |
| `scheduler/room-plans.json` | the day-before task |
| `triggers/README.md` | why there are no stand-alone triggers |
| `integrations.md` | what to connect, what is optional, the sandbox default of each |

`apply.mjs` applies all of it with the `norbix` CLI. It reads first and only
changes what differs, so it is safe to run again; `--dry-run` changes nothing.
The ids it finds or makes go to `setup/ids.local.json` and the env file
(`.env.local` or `.env`), both git-ignored.

## Rules for the AI tool

- Use the project id the user gives you. Never use an id, bucket name or key
  from anywhere else (this repo holds none).
- **Stop and ask the user** before: creating test users (step 6), connecting
  anything that costs money or touches their cloud account (an S3 bucket,
  SendGrid, Stripe), and before pointing the webhook at a real chat.
- Never ask for, print or commit a key. Keys go into Norbix Cloud, or into the
  user's own env file, by the user.
- The CLI and MCP tools set the project up. The app itself talks to Norbix only
  through the SDK (`@norbix.ai/ts`, `@norbix.ai/react-redux`); do not add raw
  HTTP calls to the app.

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
Then check that `norbix ai context --profile <name> --project <pr_…> --region <region>`
names the project (MCP: `get_ai_context`).

### 2. Settings

```bash
cp .env.example .env.local
```

Fill in `PROJECT_ID`, `NORBIX_CLI_PROFILE` and `NORBIX_REGION`. Leave `API_KEY`
empty for now (step 7). Ask the user where each sale should be posted
(`VOLUNTEER_CHAT_WEBHOOK`: their chat's incoming webhook, or a test endpoint).

### 3. Look first

```bash
npm run setup -- --dry-run
```

Tell the user what it would change. Nothing is changed yet.

### 4. Apply

```bash
npm run setup
```

It prints each change and, at the end, what waits on the user. What it does,
and the MCP tool for each part if you prefer MCP:

| Step | CLI | MCP tool |
| --- | --- | --- |
| modules | `norbix module enable <m> --yes` | `enable_email`, `enable_files`, `enable_code`, `enable_scheduler`, `enable_payments`, `enable_logging` |
| brand, app address | `norbix project set-colors`, `norbix project admin-portal set-url` | `update_project_main_color`, `update_project_accent_color`, `update_project_admin_url` |
| email sandbox | `norbix email integration save --provider Sandbox`, `… default` | `create_fake_email_integration`, `set_emails_integration_as_default` |
| collections | `norbix db schema create / update / publish`, `… settings set`, `… list-settings set` | `save_database_schema`, `publish_database_schema`, `update_database_schema_settings`, `update_database_schema_list_settings` |
| roles, policies, identity | `norbix users policies create / update`, `norbix users roles create`, `norbix identities create` | `create_policy`, `update_policy`, `create_role` |
| sign-up rules | `norbix membership settings authorization set --default-role … --registration-role …` | `update_authentication_settings` |
| templates | `norbix email template create / update` | `create_email_template`, `update_email_template` |
| webhook destination | `norbix hub webhooks saveWebhookDestination --body …` | `save_webhook_destination` |
| workflows | `norbix code workflows validate / save / publish / enable` | `validate_code_workflow`, `save_code_workflow`, `publish_code_workflow`, `enable_code_workflow` |
| scheduled task | `norbix scheduler save workflow` | `save_scheduler_task` |

Check: `npm run setup -- --dry-run` again must say "Nothing to change", apart
from what waits (below).

### 5. Storage for the slides (ask first)

Speakers upload slides, so the project needs a Files integration. Ask the user:

- their own S3 bucket, connected **without a key**:
  `npm run setup -- --only files --bucket <bucket> --aws-profile <aws profile> [--aws-region us-east-1]`
  (needs the AWS CLI signed in to that account; it sets the bucket's CORS to
  `APP_URL` and deploys a CloudFormation role only this integration may use);
- or a storage they connect in Norbix Cloud → Files themselves (make it the
  default), then `npm run setup -- --only files` to pick it up.

### 6. Demo data and test users (ask before the users)

```bash
npm run seed
```

adds the demo conference: 4 rooms, 35 slots, 40 speakers, 37 talks, 47 paid
tickets (made-up people, example.com addresses). **Ask the user** before the
test logins: Noor (Organiser), Priya, Daan and Marcus (Speakers), Emily
(Attendee). They sign in with example.com addresses that deliver nowhere.

```bash
cp demo-logins.example demo-logins.local
```

Let the user choose the passwords in `demo-logins.local` (git-ignored), then:

```bash
npm run seed -- --users
```

```bash
npm run setup -- --only workflows
```

```bash
npm run reset
```

("Proposal review" waits for Noor, so it is made after her; the reset links the
speakers to their logins and starts three reviews that wait for her.)

Without test users, the user names their own organiser:
`ORGANISER_USER_ID=usr_…` in the env file, then `npm run setup -- --only workflows`.

### 7. The app's API key

The app's server calls Norbix as the project's Admin Portal service user. Ask
the user to make it and put the key in `.env.local` as `API_KEY` themselves:
Norbix Cloud → Project settings → Admin portal, or with the CLI:

```bash
norbix users register --service --name "Stagecall app" --role "Admin Portal Manager"
```

```bash
norbix project admin-portal set-service-user <usr_…>
```

```bash
norbix users api-keys issue <usr_…> --name "Stagecall app" --expires-in-days 90
```

(the key is shown once; the user copies it into `.env.local`).

### 8. Card payment: Stripe in test mode (optional, ask first)

Norbix's own order checkout works with Montonio or Neopay only, so a Stripe
card payment goes through a Stripe Payment Link and Stripe's webhook to Norbix.
Only test-mode keys; the user enters them, never you.

1. The user saves the Payments integration with their Stripe **test** secret
   and publishable keys: `norbix payments integration save --provider Stripe --name "Stripe (test)" --config @stripe-test.json`
   (MCP: `save_payments_integration`).
2. Norbix Cloud → Payments → the integration shows its **Webhook URL**
   (`<hub>/v3/payments/webhooks/<account>/<project>/stripe/<integration>`). In
   Stripe (test mode) → Developers → Webhooks, add it for
   `checkout.session.completed`.
3. The user saves the integration again with `--id <integration>` and the
   endpoint's `whsec_…` as `webhookSigningSecret`.
4. A Stripe test-mode **Payment Link** for the ticket, "after payment" back to
   the app; its address goes into the env file as `TICKET_PAYMENT_LINK`.
5. Publish "Ticket paid": `npm run setup -- --only workflows --with-payments`.
   Then check its `Trigger.Payment` paths against the first test event
   (`norbix payments webhook-runs`). Marking a ticket paid starts "Ticket sold".

### 9. Switches only Cloud has

- **Invitation email**: Norbix Cloud → Membership → Authorization →
  "Invitation" email on. Without it a speaker Noor invites gets the login but
  no email.

### 10. Run and check

```bash
npm run dev
```

Open http://localhost:3211 and sign in as Noor. Then follow
`docs/how-to-use.md`. The same story runs headless (screenshots go to
`screenshots/`):

```bash
node scripts/demo-run.mjs daan --propose
```

```bash
node scripts/demo-run.mjs noor --accept "Offline-first"
```

Check every email at the campaign level (Cloud → Emails → Campaigns, or
`norbix email campaigns`): a workflow's email step says "succeeded" even when
the campaign fails.

## Back to a clean demo

```bash
npm run reset
```

empties the six collections, stops the review runs that still wait and loads
the demo again. `--dry-run` shows what would go. The waits end after 7 days
(Norbix's limit): reset before a recording.

## Change something

Edit the file in `setup/norbix`, then `npm run setup -- --dry-run` and
`npm run setup`. A schema change becomes a new published version, a workflow
change a new published version; a changed template is updated in place.
`apply.mjs` never deletes anything: remove a collection, workflow or template
in Cloud yourself.
