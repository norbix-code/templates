# Stagecall

## What it is

Stagecall runs a developer conference in one app. Speakers send a proposal with
their slides and hear back **by email, by name**. Accepted talks drop into time
slots and rooms, and **a moved talk tells its speaker**. A venue map shows where
each room is. Tickets are paid by card (Stripe, test mode), **each sale goes to
the volunteers' chat by a webhook**, and **the day before**, every attendee gets
their own room plan by email.

It is for a small organising team (Noor and her volunteers, in the demo), their
speakers and their attendees. It is a working example built on
[Norbix](https://norbix.ai): sign-in, data, files, emails, workflows, the
scheduler and webhooks are all Norbix; this repo is the web app plus the
Norbix setup as files. Not a finished product.

![The schedule](docs/images/schedule.png)

## Live demo

<https://stagecall.norbix.io> will run this app with demo mode on
(`DEMO_MODE=true`); it is not deployed yet. The shared data goes back to its
starting state every night.

| Way in | What you may do |
| --- | --- |
| **Look around** | see the whole conference (proposals, schedule, speakers, tickets, the venue map); change nothing |
| **Try as manager** | accept or decline proposals, place and move talks, sell a ticket at the desk; nothing can be deleted or uploaded, no user can be made |
| **Create your own account** | not open yet (see [docs/demo-mode.md](docs/demo-mode.md), "Own scope") |

Tickets in the demo are imitated: buying one marks it paid at once, with no
payment provider and no money ("Demo: no money moves"), and the sale still
goes to the volunteers' chat by webhook. Every email the workflows send stays
in Norbix's sandbox. The limits are Norbix roles and policies
(`setup/norbix/roles/demo-viewer.json`, `demo-manager.json`), not hidden
buttons: `npm run test:demo-access` signs in as each demo login and shows that
Norbix refuses the rest (output: [docs/demo-access-proof.txt](docs/demo-access-proof.txt)).
The demo logins' passwords stay on the server. Social sign-in shows as an
example and is switched off, and no search engine lists the site
(`robots.txt`, `noindex`). How it is built: [docs/demo-mode.md](docs/demo-mode.md).

## Run it with your AI tool

1. **Create a project in Norbix** ([cloud.norbix.ai](https://cloud.norbix.ai))
   and connect your AI tool to it: Project → Integrations → **Connect your AI**,
   copy the prompt into your AI tool.
2. **Point your AI tool at this repo** with this prompt (put in your project id):

   ```text
   Clone https://github.com/norbix-code/templates, work in its `stagecall` folder, read stagecall/README.md and stagecall/setup/README.md,
   and set this project up in my Norbix project <pr_…>. Ask me before you create
   test users or connect anything that costs money.
   ```

3. **What it will do and ask you.** It signs the Norbix CLI in (you approve in
   the browser), runs `npm run setup` (six collections, roles, four email
   templates, five workflows, the day-before task, sandbox email) and then asks
   you:
   - where each ticket sale is posted (your chat's incoming webhook, or a test
     endpoint);
   - where the slides go (your own S3 bucket, connected without a key, or
     another storage you connect in Norbix Cloud);
   - whether to create the **test people** (Noor, three speakers, an attendee)
     and their passwords;
   - to create the app's **API key** and put it in `.env.local`;
   - optionally: **Stripe in test mode** for card payment, a SendGrid key for
     real email, and to switch the invitation email on in Cloud.

## Run it yourself

You need Node.js 22.12 or newer, the Norbix CLI (`npm install -g
@norbix.ai/cli`) signed in to your project, and, for an S3 bucket, the AWS CLI.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Fill in `PROJECT_ID`, `NORBIX_CLI_PROFILE`, `NORBIX_REGION` and
`VOLUNTEER_CHAT_WEBHOOK`, then:

```bash
npm run setup
```

```bash
npm run seed
```

```bash
npm run dev
```

and open <http://localhost:3211>. Until the env file names a project and an API
key the app shows a page that says what is missing. The full order, with the
slides storage, the test people, the API key and Stripe, is in
[`setup/README.md`](setup/README.md). `npm run setup -- --dry-run` shows what
it would change first; running it again changes nothing.

With Docker (reads the same env file):

```bash
docker compose up
```

Built on 2026-12-02 with: Next.js 16.4, React 19.3, Redux Toolkit 2.16,
`@norbix.ai/ts` 4.82, `@norbix.ai/react-redux` 1.33, Tailwind CSS 4.3 with
Headless UI 2.2, TypeScript 6.0, Vitest 5, Playwright 1.61.

## Deploy

```bash
docker build -t stagecall .
```

The image is Next.js `standalone`, runs as a non-root user and listens on port
3211. Every setting is read when the container starts, nothing is baked in:

| Variable | What |
| --- | --- |
| `PROJECT_ID` | your Norbix project (`pr_…`) |
| `API_KEY` | the key of the project's Admin Portal service user (secret; server only) |
| `FILES_INTEGRATION_ID`, `REVIEW_WORKFLOW_ID`, `ORGANISER_ROLE_ID`, `SPEAKER_ROLE_ID` | written by `npm run setup` |
| `TICKET_PAYMENT_LINK` | the Stripe test-mode Payment Link (empty: tickets are only reserved) |
| `VOLUNTEER_CHAT_URL` | a link to the volunteers' chat, shown on Tickets |
| `ENV`, `HUB_BASE_URL`, `API_BASE_URL` | optional (see `.env.example`) |

It runs on any container platform (Fly.io, Render, Cloud Run, ECS, a VM with
Docker). When it has its own address, tell Norbix: set `APP_URL=https://…` and
run `npm run setup -- --only brand` (it is the link in emails and an allowed
origin), and add the address to your slides bucket's CORS list
(`npm run setup -- --only files --bucket …` sets it for a new bucket).

## Use it

Step by step, with screenshots: [`docs/how-to-use.md`](docs/how-to-use.md).

| Who | Role | In the demo |
| --- | --- | --- |
| Noor Bakker | Organiser | reviews proposals, builds the schedule, sees the tickets |
| Daan de Vries | Speaker | sends a proposal with slides |
| Priya Raman | Speaker | her talk gets moved |
| Marcus Bell | Speaker | his proposal waits for review |
| Emily Clarke | Attendee | buys a ticket, stars talks for her room plan |

These test logins exist only after you agreed (`npm run seed -- --users`); their
emails and passwords are in your git-ignored `demo-logins.local`. Anyone can
also **Create account** and becomes an attendee. `npm run reset` brings the
demo back (three proposals waiting for Noor, Daan and Emily with nothing yet).

## How it works

Which module does what, the data model and the flow of a proposal, a moved
talk, a ticket and the day-before email: [`docs/how-it-works.md`](docs/how-it-works.md).

| Need | Norbix module |
| --- | --- |
| sign-in, sign-up, invitations, roles | Membership |
| speakers, talks, rooms, slots, tickets, attendees | Database (own records for speakers, talks, attendees, tickets) |
| slides | Files (your S3 bucket, keyless) |
| proposal answered by email, moved talk email | Workflows (a wait for the organiser's approval) + Email |
| each sale to the volunteers' chat | Workflow + Webhooks |
| room plan the day before | Scheduler + Workflows + Email |
| card payment | Payments (Stripe, test mode) |

## Change it

Ask your AI tool to change `setup/norbix` and run `npm run setup` again (it
shows what it changes; `--dry-run` first).

| To add | Change | Then |
| --- | --- | --- |
| a field | `setup/norbix/schemas/<collection>.json` (schema, form, list), the type in `src/features/conference/types.ts`, the page that shows it | `npm run setup -- --only collections` |
| a role | a file in `setup/norbix/roles/` with its policy; the menu in `src/components/layouts.tsx` | `npm run setup -- --only roles,signUp` |
| an email | an `.mjml` file and an entry in `setup/norbix/templates/templates.json`; an `email.send` step that names it | `npm run setup -- --only templates,workflows` |
| a workflow step | `setup/norbix/workflows/*.yaml` | `npm run setup -- --only workflows` |
| your own event | `src/features/conference/event.ts` (name, place, days, price), `setup/demo/demo-data.mjs`, the cron and day in `setup/norbix/scheduler/room-plans.json`, the header line in the templates | `npm run setup`, `npm run reset` |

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
Against the real project, `node scripts/demo-run.mjs …` drives the whole story
and saves screenshots (see the top of that file).

## What is real and what is not

| Part | Real? |
| --- | --- |
| Sign-in, roles, own records, invitations | real (Membership, Database); the invitation **email** needs a switch in Cloud (Membership → Authorization), which the CLI cannot turn on |
| Slides | real (Files, your bucket, no stored key) |
| Review, emails, moved-talk emails, room plans | real workflows; email goes to the **sandbox** ("Test Me": listed in Cloud, delivered nowhere) unless you connect SendGrid or another provider |
| Webhook to the volunteers' chat | real, signed; in the demo a free test endpoint |
| Card payment | **not yet**: tickets are reserved; Stripe test mode is a few steps (setup/README.md, step 8); the "Ticket paid" workflow is in `setup/norbix` but published only with `--with-payments` |
| SendGrid | optional; added with a **placeholder key**, switched off |
| SMS, push, AI model | not used |
| People, companies, talks, the venue | made up; example.com addresses |

Tested on 2026-12-02 against a real project: a proposal with slides; Accept
and Decline with the speaker's email; placing and moving talks with their
emails; the venue map; invitations; sign-up as attendee; slides opened by the
speaker and the organiser; a ticket set to paid (standing in for Stripe) and
its one signed delivery; the Scheduler firing the room plans on its own (48
emails). Every email was checked at the campaign level.

### Known limits

- Every signed-in user can read `talks`, including proposals in review and the
  speakers' emails: a policy cannot filter by a field.
- Own-record access lets a speaker change their own talk's status, and an
  attendee their own ticket's, by calling the API directly (the app never
  does).
- Speaker is an allowed sign-up role (Norbix needs it for invitations); it
  grants the same data access as Attendee.
- "Room plans" and "Ticket sold" read at most 100 tickets per call.
- A review waits at most 7 days; reset before a recording.

### Norbix gaps found while building it

1. A workflow's `email.send` step reports *succeeded* while its campaign fails
   (`CM-ERRORS-CAMPAIGNS-024`); only the campaign's batch says why.
2. A value used only inside an email template's Razor code arrives empty
   ("token(s) that were not provided"); print it as a token. `(string)@Model.X`
   in code and `string.IsNullOrWhiteSpace` do not compile.
3. A record id in a workflow filter needs `{"$oid": …}`; a plain string matches
   nothing and `validate` does not warn.
4. A bulk insert (`db insert-many`) does not start `database.record.inserted`
   workflows.
5. Webhook destinations take only Norbix's own event names (a custom one is
   refused, `CM-ERRORS-PROPERTY-002`) and receive every platform event of that
   name: subscribed to `database.record.updated`, the chat got every record
   change. Stagecall uses `database.record.replaced`, which it never emits.
6. No CLI command adds a webhook destination (`norbix hub webhooks
   saveWebhookDestination` does).
7. The invitation email cannot be switched on from the CLI (the settings
   update answers success and changes nothing).
8. Norbix's order checkout cannot use Stripe (Montonio or Neopay only).
9. The workflow sandbox has no helper functions, arrays, `Array.Sort` or
   `string.CompareOrdinal`.
10. A workflow wait lasts at most 7 days.
11. `scheduler save workflow` needs `--initiator` when the caller is an AI
    service user ("User not specified").
12. `users register --skip-default-role` also leaves out Authenticated.
13. Inviting with a role needs that role on the registration list
    (`CM-ERRORS-MEMBERSHIP-020`), and the login gets exactly the roles named.
14. Norbix stores a reference's `collectionId` as the collection name and
    re-indents stored MJML (compare loosely when checking for changes).

## Licence

MIT, see [`LICENSE`](LICENSE). Built on the Norbix admin starter
([norbix-code/admin](https://github.com/norbix-code/admin), commit `ab63fb1`)
through the Shoebox example; the starter's own guide is in
[`docs/starter-README.md`](docs/starter-README.md).
