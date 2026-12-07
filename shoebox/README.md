# Shoebox

## What it is

**Mia's invoice inbox, on Norbix.** Mia runs a small bookkeeping office. She
invites her clients; each client signs in and sends invoices: one photo, or a
whole unsorted pile. Every file starts a Norbix workflow: an AI model reads it
(supplier, VAT id, number, date, currency, net, tax per rate, total, and
whether it is an invoice, a receipt or a credit note), and Mia's rules sort it
by client and month and decide: everything is there → **processed**;
something cannot be read or is missing → **adjustments required**, and the
client gets an email about that one file; a question for an accountant → it
**waits for Mia**, who approves it or sends it back. Mia sees everything by
client and month, gets a daily summary email, matches bank statements against
the invoices, and exports Excel, CSV or a Xero bills file.

It is for developers who want to see a real app on Norbix (sign-in, data,
files, AI, workflows, email, scheduler) and change it. It is a working proof of
concept, not a finished product.

![Mia's invoices](docs/images/mia-1-signed-in.png)

## Run it with your AI tool

1. **Create a project in Norbix** ([cloud.norbix.ai](https://cloud.norbix.ai))
   and connect your AI tool to it: Project → Integrations → **Connect your AI**,
   copy the prompt into your AI tool.
2. **Point your AI tool at this repo** with this prompt (put in your project id):

   ```text
   Clone https://github.com/norbix-code/templates, work in its `shoebox` folder, read shoebox/README.md and shoebox/setup/README.md,
   and set this project up in my Norbix project <pr_…>. Ask me before you create
   test users or connect anything that costs money.
   ```

3. **What it will do and ask you.** It signs the Norbix CLI in (you approve in
   the browser), runs `npm run setup` (collections, roles, templates,
   workflows, the daily task, sandbox email) and then asks you:
   - where the invoice files go (your own S3 bucket, connected without a key,
     or another storage you connect in Norbix Cloud);
   - to add an **AI model** with your own provider key (the reading needs it;
     every file read is one model call);
   - whether to create the **test people** (Mia and three clients) and their
     passwords;
   - to create the app's **API key** in Norbix Cloud and put it in `.env.local`;
   - optionally a SendGrid key for real email, and to switch the invitation
     email on in Cloud.

## Run it yourself

You need Node.js 22.12 or newer, the Norbix CLI (`npm install -g
@norbix.ai/cli`) signed in to your project, and, for an S3 bucket, the AWS CLI.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Fill in `PROJECT_ID`, `NORBIX_CLI_PROFILE` and `NORBIX_REGION`, then:

```bash
npm run setup
```

```bash
npm run seed
```

```bash
npm run dev
```

and open <http://localhost:3210>. Until the env file names a project and an API
key the app shows a page that says what is missing. The full order, with the
file storage, the AI model, the test people and the API key, is in
[`setup/README.md`](setup/README.md).

With Docker (reads the same env file):

```bash
docker compose up
```

Built on 2026-12-02 with: Next.js 16.4, React 19.3, Redux Toolkit 2.16, React
Router 7.18, `@norbix.ai/ts` 4.82, `@norbix.ai/react-redux` 1.33, Tailwind CSS
4.3 with Headless UI 2.2, TypeScript 6.0 (`typescript-eslint` supports up to
6.0), ESLint 10, Prettier 3.10, Vitest 5, Playwright 1.61.

## Deploy

```bash
docker build -t shoebox .
```

The image is Next.js `standalone`, runs as a non-root user and listens on
`PORT` (default 3000; `GET /api/health` answers `{"ok":true}`). Every setting
is read when the container starts, nothing is baked in:

| Variable | What |
|---|---|
| `PROJECT_ID` | your Norbix project (`pr_…`) |
| `API_KEY` | the key of the project's Admin Portal service user (secret; server only) |
| `FILES_INTEGRATION_ID`, `INBOX_WORKFLOW_ID`, `ACCOUNTANT_ROLE_ID` | written by `npm run setup` |
| `ENV`, `HUB_BASE_URL`, `API_BASE_URL` | optional (see `.env.example`) |

It runs on any container platform (Fly.io, Render, Cloud Run, ECS, a VM with
Docker). When it has its own address, tell Norbix: set `APP_URL=https://…` and
run `npm run setup -- --only brand` (it is the link in emails and an allowed
origin), and add the address to the CORS list of your file storage bucket.

## Use it

Step by step, with screenshots: [`docs/how-to-use.md`](docs/how-to-use.md).

Test logins, after `npm run seed -- --users` (only made after you agreed):
the emails and passwords are in `demo-logins.local` (git-ignored). Users of the
project, not real people; example addresses that deliver nowhere.

| Who | Role |
|---|---|
| Mia Hoffman | Accountant |
| Marcus Reed, Reed Deliveries | client |
| Tom Walker, Walker Carpentry | client |
| Sarah Collins, Bright Bakery | client |

Mia's clients list also holds eleven clients without a login, so it looks like
a real office.

## Live demo

<https://shoebox.norbix.io> runs this app in demo mode (`DEMO_MODE=true`).
Three ways in on the sign-in page:

- **Look around**: view only. Mia's office with every client's invoices, the
  bank statements, the clients list and the export; you change nothing.
- **Try as manager**: you work as Mia. Answer the invoice that waits for her,
  write to clients, confirm or link bank lines. You cannot delete, send files
  in, invite people or read other users.
- **Create your own account**: not open yet.

What is limited and why: the limits are Norbix roles and policies, not hidden
buttons (`npm run test:demo-access` checks that Norbix refuses the rest; all
checks passed against the live project on 2026-12-07). The manager's Approve /
Send back goes through the app's server, because the Norbix right to answer
from the browser would also let a visitor start the AI reading. No visitor
can send a file in, because a file starts an AI reading that costs money and a
public upload is open to abuse. Emails go to the sandbox integration only:
they are made and listed in Norbix, never delivered. The social sign-in
buttons are switched off, and no search engine lists the demo. The shared data
goes back to its starting state every night. How it is built:
[`docs/demo-mode.md`](docs/demo-mode.md). Demo logins and keys are only in
the server's settings, never in this repo.

## How it works

The data model, the flow of an invoice through the workflows and who may read
what: [`docs/how-it-works.md`](docs/how-it-works.md).

| Need | Norbix module |
|---|---|
| sign-in, invitations, roles | Membership |
| invoices, statements, clients, profiles, categories | Database (collections and a taxonomy) |
| the invoice and statement files | Files (S3, keyless) |
| reading a file | AI model in a Workflow step |
| Mia's rules, approvals, messages, the daily summary | Workflows |
| emails and push | Email and Push templates (sandbox by default) |
| every day at 17:00 | Scheduler |
| run logs | Logs |

## Change it

Ask your AI tool to change `setup/norbix` and run `npm run setup` again (it
shows what it changes; `--dry-run` first).

| To add | Change | Then |
|---|---|---|
| a field | `setup/norbix/schemas/<collection>.json` (schema and form), the type in `src/features/inbox/types.ts`, the page that shows it | `npm run setup -- --only collections` |
| a role | a file in `setup/norbix/roles/` with its policy | `npm run setup -- --only roles` |
| an email | an `.mjml` file and an entry in `setup/norbix/templates/templates.json`; an `email.send` step that names it | `npm run setup -- --only templates,workflows` |
| a rule or a workflow step | `setup/norbix/workflows/*.yaml` (the C# of Mia's rules is the step `rules` in `invoice-inbox.yaml`) | `npm run setup -- --only workflows` |
| a category | `setup/norbix/taxonomies/expense-categories.json` and the `category` enum in `invoice-inbox.yaml` | `npm run setup -- --only taxonomies,workflows` |

Checks (all passed on 2026-12-02):

```bash
npm run lint
```

```bash
npm run format:check
```

```bash
npm run typecheck
```

```bash
npm test
```

```bash
npm run test:e2e
```

The browser tests run against a fake Norbix host, so no real project is needed.
Against the real project: `node scripts/check-access.mjs` (who may read what)
and `node scripts/demo-run.mjs …` (drives the screens).

## What is real and what is not

| Part | Real? | How |
|---|---|---|
| Sign-in, invitation, roles | real | Norbix Membership. The invitation **email** is off until you switch it on in Cloud |
| A client sees only their own data | real, checked through the API | own records, own files; `scripts/check-access.mjs` |
| Upload | real | the browser gets an upload link from Norbix Files and sends the file straight to the storage |
| Duplicate check | real | SHA-256 of the file in the browser; a second copy is "Sent twice" and not read |
| AI reading | real | the workflow's AI step with your model, the answer checked against a JSON schema |
| Mia's rules | real | C# in the workflow step `rules` |
| Emails, push, SMS | sandbox | the "Test Me" integrations: every message is made and listed in Cloud, nothing leaves Norbix. SendGrid can be added with a placeholder key; the real key is yours |
| Rows update without a reload | real, by asking again | every 2 seconds while a file is on its way |
| The people, companies, invoices and statements | made up | example domains, 555 numbers; generators in `demo-files/_source/` |
| Xero export | real file, not your codes | account codes and tax rate names must be your organisation's |

Known limits:

- Clients use the built-in "Authenticated" role, which also lets them change
  their own invoice rows through the API. A real app would give clients a role
  with create and read only. A client who calls the API directly can read the
  raw model answer and `read_error` on their own rows; the page never shows them.
- An invoice that waits for Mia longer than seven days goes back to the client
  by itself, and the record still names Mia as the one who decided.
- The conversation is written back whole (the records API takes no append
  operator): two people writing in the same second could lose one message.
- Bank statements: not card statements with several currencies per line, not
  more than about 200 lines, not one payment for several invoices or part of one.
- "Choose files" has no file-type filter (macOS greyed out real PDFs); every
  file is checked in the app instead.

Gaps found in Norbix while building it:

| What | Exact call / answer |
|---|---|
| The invitation email cannot be switched on from the CLI or the AI tools | `norbix membership settings authorization set` has no invitation flag; the AI tools have only `get_authorization_settings` |
| `inviteUser` with the invitation email off says success and sends nothing | `{"responseStatus":{"isSuccess":true}}`, user status Invited, no campaign |
| A workflow with an AI step cannot be saved, not even as a draft, while the project has no AI model | `CM-ERRORS-WORKFLOWS-026` |
| The currency field accepts only some currencies | `CM-ERRORS-SCHEMA-010 Value "DKK" is not defined in enum` (also PLN, CZK); `db schema rules` does not list the allowed ones |
| A file field with `storages` is refused | `CM-ERRORS-SCHEMA-010 Property 'storages' has not been defined` although Cloud's schema builder writes it |
| A record's owner and a user reference are different ids | `_meta.responsibleUserId` is a GUID, a user field holds `usr_…`; a workflow cannot match them, so the page writes `uploaded_by` |
| An update with `$push` gives no useful error | "Property Update creation failed" (the docs say `CM-ERRORS-DATABASE-035`) |
| The workflow sandbox cannot make a list or parse JSON | `new object[0]` and `Nbf.Deserialize` are refused |
| A schema field cannot be "text or empty" inside an array item | `"type": ["string", "null"]` → `CM-ERRORS-SCHEMA-010 … unknown 'type'` |
| An email template value used only inside Razor code is not passed | the campaign fails `CM-ERRORS-EMAILS-021` while the workflow's `email.send` step says succeeded; work-around `@{ var problem = (string)@Model…; }` |
| `render_template_preview` cannot render `@Model.Nbf.*` | "The model does not contain a definition for 'Nbf'" |
| `ai.invoke` with `temperature: 0` | fails at run time for some models (HTTP 400 from the provider); `validate` does not warn |
| A workflow start condition reads the record as `New` | `Trigger.New` passes `code workflows validate` but fails in `trigger pre-execute-test` |
| The CLI cannot create an email signature or footer | `norbix email signature(s)` / `footer(s)` only show and list; the templates carry their signature and footer inline |
| CLI sign-in | a code lasts 10 minutes; a poll once answered HTTP 502; after `norbix login` without `--project`, project commands need a per-project sign-in and `--region` |

## Licence

MIT, see [`LICENSE`](LICENSE). Built on the Norbix admin starter
([norbix-code/admin](https://github.com/norbix-code/admin), commit `ab63fb1`);
its own guide is in [`docs/starter`](docs/starter/starter-README.md).
