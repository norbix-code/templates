# Pawbook: a vet clinic CRM on Norbix

## What it is

Pawbook is a small CRM for a vet clinic, built on [Norbix](https://norbix.ai).
Every owner, every pet and every visit are in one place. Open a pet and its
whole story is there: weight over time, allergies, needs, treatments, the last
visits. After a visit the vet adds one note and books the next one. Reminders
go out on their own: a text before a vaccine is due, a text the day before a
visit, a birthday card by email. Offers go only to owners of pets that need the
product, and only to owners who said yes.

It is for a clinic team (reception and vets), and for developers who want a
working example of Norbix: a database with relations, roles, files, the
scheduler, workflows, SMS and email templates, campaigns and marketing
preferences. It is a proof of concept, not a finished product.

![The week](screenshots/story-1-week.png)

## Live demo

<https://pawbook.norbix.io> will run this app with demo mode on (`DEMO_MODE=true`);
it is not deployed yet.
The shared data goes back to its starting state every night.

| Way in | What you may do |
| --- | --- |
| **Look around** | see the whole clinic; change nothing |
| **Try as manager** | write visit notes and book visits (the role may also add and edit owners and pets through the API); nothing can be deleted, uploaded or sent |
| **Create your own account** | not open yet (see [docs/demo-mode.md](docs/demo-mode.md), "Own scope") |

The limits are Norbix roles and policies (`setup/norbix/roles/demo-viewer.json`,
`demo-manager.json`), not hidden buttons: `npm run test:demo-access` signs in
as each demo login and shows that Norbix refuses the rest. No SMS or email
leaves the demo, and the demo logins' passwords stay on the server. Social
sign-in shows as an example and is switched off, and no search engine lists
the site (`robots.txt`, `noindex`). How it is
built, for another app to copy: [docs/demo-mode.md](docs/demo-mode.md).

## Run it with your AI tool

1. **Create a project in Norbix** ([cloud.norbix.ai](https://cloud.norbix.ai))
   and connect your AI tool to it: Project → Integrations → **Connect your
   AI**, and copy the prompt it gives into your AI tool (Claude Code, Cursor,
   ChatGPT, …).
2. **Point your AI tool at this repo:**

   ```text
   Clone https://github.com/norbix-code/templates, work in its `pawbook` folder, read pawbook/README.md and pawbook/setup/README.md, and set this project up in my Norbix project <your project id>. Ask me before you create test users or connect anything that costs money.
   ```

3. **What the AI will do:** sign the Norbix CLI in to your project (you open
   one link), show you what `npm run setup -- --dry-run` would create, then
   create the collections, roles, templates, workflows and scheduled tasks
   from `setup/norbix/`, start the app and walk through it with you.
   **What it will ask you:** whether to store pet records in an S3 bucket of
   yours (optional), whether to add a real email or SMS provider (optional;
   the Norbix sandbox works without one), and whether it may create the test
   users (3 staff logins and 25 made-up owners).

## Run it yourself

You need Node.js 22 or later, the Norbix CLI (`npm i -g @norbix.ai/cli`)
signed in to your project, and, only for pet records, the AWS CLI.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Fill in `PROJECT_ID`, `NORBIX_REGION` and, if you use one, `NORBIX_PROFILE`
(see the comments in the file).

```bash
npm run setup -- --dry-run
```

```bash
npm run setup
```

```bash
npm run seed -- --with-users
```

```bash
npm run dev
```

Open <http://localhost:3212> and sign in with a login from `demo-logins.local`.
`npm run reset` brings the demo back to a clean state with today's dates.

With Docker (the settings come from `.env.local`):

```bash
docker compose up --build
```

(the container listens on 3000; compose maps it to <http://localhost:3212>)

## Deploy

```bash
docker build -t pawbook .
```

The image is a Next.js standalone server on `PORT` (default 3000; health check `GET /api/health`), running as a non-root
user. It runs on any container platform. Give it the variables from
`.env.local` the app reads: `PROJECT_ID`, `API_KEY` (secret), and the ids
`FILES_INTEGRATION_ID`, `SMS_INTEGRATION_ID`, `EMAIL_INTEGRATION_ID`,
`OFFER_SMS_TEMPLATE_ID`, `RECEPTION_ROLE_ID`, `VET_ROLE_ID`, `OWNER_ROLE_ID`. For a
public demo also the `DEMO_*` settings ([docs/demo-mode.md](docs/demo-mode.md));
`.env.example` lists them all.
Then, in Norbix: set the app's address (`APP_URL` in `.env.local` and
`npm run setup -- --only project`, or Cloud → Project settings → Admin portal
URL), and add that address to the file bucket's CORS (run the files step again
with the new `APP_URL`).

## Use it

How to use it, screen by screen: [docs/how-to-use.md](docs/how-to-use.md).

Test logins (made-up people) are in `demo-logins.local`, which is git-ignored
and written by `npm run seed -- --with-users`, only after you agreed to the
test users.

| Who | Role | Sees |
| --- | --- | --- |
| Emma Clarke | Reception | Week, Owners (adds owners, changes their offers answer), Offers |
| Lucas van Dijk | Vet | Week, Owners, pets; writes visit notes and books visits |
| Hannah Brooks | Vet | the same |

The 25 owners never sign in. They are Norbix users with the role **Pet
owner**, so they can receive texts and keep their answer to offers.

## How it works

The data model, the flow of a visit and an offer, and the code:
[docs/how-it-works.md](docs/how-it-works.md).

| Need | Norbix module |
| --- | --- |
| staff sign-in, who may do what | Membership (roles Reception, Vet; policies) |
| owners who get messages and choose offers | Membership (role Pet owner, marketing preferences) |
| owners, pets, visits, treatments, products | Database |
| lab results, X-rays | Files |
| texts and the birthday card | SMS and Email templates |
| reminders every day | Scheduler → Workflows |
| an offer to the right owners | SMS campaign, Marketing template with the tag `offers` |

## Change it

Everything Norbix holds is described in `setup/norbix/`: ask your AI tool to
change a file there, then run `npm run setup` again.

| To change | Edit | Then |
| --- | --- | --- |
| a field of a pet, owner, visit | `setup/norbix/schemas/<collection>.json` (field, form and list columns) and `src/features/clinic/types.ts` | `npm run setup -- --only schemas` makes new collections; change an existing one in Cloud or with `norbix db schema update` |
| who may do what | `setup/norbix/roles/*.json` | `npm run setup -- --only roles` |
| a text or the birthday card | `setup/norbix/templates/` | `npm run setup -- --only templates` |
| a reminder (when, who, what) | `setup/norbix/workflows/*.yaml`, `setup/norbix/scheduler/*.json` | `npm run setup -- --only workflows,scheduler` |
| a page | `src/features/clinic/pages/` | `npm run dev` |

## What is real and what is not

| Part | Real? |
| --- | --- |
| sign-in, roles, who may read and change what | real: Norbix Membership, roles and policies |
| records, files, reminders, offers, offers answers | real Norbix calls; nothing is faked in the app |
| SMS and email | real campaigns through Norbix's **sandbox** integrations: made, rendered and listed in Norbix Cloud, not delivered to a phone or a mailbox. Add a real provider to deliver (it costs money) |
| SendGrid | an integration with a placeholder key, not the default, when you give `SENDGRID_FROM` |
| people, pets, visits, phone numbers, the lab result PDF | made up: example.com, US 555-01xx numbers |
| clinic time | UTC everywhere (reminders, demo data, pages) |
| medical content | none in any message: reminders name the date, the offer names the product and says "ask us at your next visit" |

### The story, run once for real (2026-12-02)

`npm run reset`, then `node scripts/story.mjs` (headless browser, saves
`screenshots/story-*.png`) and the reminder workflows:

| Story line | Result |
| --- | --- |
| each owner, each pet, every visit in one place | works: 25 owners, 40 pets, about 210 visits |
| open a pet: weight, allergies, treatments, last three visits | works |
| the vet adds one note, the next visit is booked | works |
| a text before the next vaccine | works: "Pawbook Vet Clinic: Bella is due for DHPP vaccine on Dec 9. Reply or call +1 555 0100 to book a time." (sandbox, Accepted); the Scheduler task fired it on its own (run source `scheduler`) |
| a text the day before a visit | works: "…Ziggy is booked with us tomorrow at 10:30…" |
| a birthday card by email | works: "Happy birthday, Bella!" in the clinic's colours (sandbox, Accepted) |
| an offer only to owners of pets that need it and said yes | works: 8 owners sent to Norbix, 6 Accepted, 2 Blocked by Norbix |
| an owner's message preferences | works: shown and switched in Pawbook (tried both ways), kept in Norbix |
| records (files), new owner | work |

Not tried: a text to an owner added in the app (Norbix status "Invited").

Norbix Cloud screens of the same run, in `screenshots/cloud-*.jpg`: the three
scheduler tasks; the SMS campaigns; the vaccine text to Olivia ("Bella is due
for DHPP vaccine on Dec 9…", Accepted, sandbox); the birthday email in Cloud's
preview; the offer campaign ("2 blocked: stopped by the recipient's
preferences", 6 sent, 2 blocked). Cloud has no screen that shows an owner's
"no" (see gaps), so that one is shown in Pawbook (`story-7-owner-said-no.png`).

### Checks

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

Unit tests (Vitest) cover the clinic rules; browser tests (Playwright) run
against a fake Norbix host, so no project is needed. Versions: Next.js 16.4.6,
React 19.3.1, Redux Toolkit 2.16.0, `@norbix.ai/ts` 4.82.0,
`@norbix.ai/react-redux` 1.33.0, Tailwind CSS 4.3.5, Headless UI 2.2.10,
TypeScript 6.0.3, Vitest 5.1.2, Playwright 1.61.1, Norbix CLI 1.97.2.

### Gaps found in Norbix

| What | Exact call / answer |
| --- | --- |
| recording a contact's consent fails (support case `sup_52JIKc8tRJIP5DgRmDsm5X`) | `norbix users contacts consent ct_… Sms` → `POST …/membership/users/ct_…/marketing-state/Sms/consent` `{"lawfulBasis":"Consent","source":"UserOptIn"}` → `CM-ERRORS-GENERIC-028` "The request body could not be read" |
| a contact (no login) cannot get an SMS | `sms campaign create --audience users --user ct_…` → `CM-ERRORS-PROPERTY-002 Property Recipients creation failed`; `--audience all-users --tag …` reaches no contact (`CM-ERRORS-CAMPAIGNS-014`) |
| an SMS template cannot read the recipient | `Hi @Model.User.FirstName` → every message fails `CM-ERRORS-GENERIC-029 The model does not contain a definition for 'User'`, although `sms template tokens` lists `User.FirstName`; the recipient's `User.FirstName` token is also empty for users registered with `--first-name` (email too) |
| workflow token mappings with resolver `NotSet` render empty | `sms.send` `mappedTokens: [{key, value, resolver: "NotSet"}]` → the campaign holds the values, the text shows them blank; `Custom` works; `validate` does not warn |
| `getUsers` `roleNames` takes role ids | `GET /v3/membership/auth?roleNames=Pet owner` → `CM-ERRORS-PROPERTY-002 … Expected prefix: pr_` |
| creating an SMS campaign needs `project:read` on settings | a role with `sms:create` → `403 CM-ERRORS-MEMBERSHIP-039 … project:read on project:settings:all`; a workflow identity → `CM-ERRORS-TRIGGERS-014` |
| a role in an invitation needs the registration-role list | `inviteUser` with `roles` → `CM-ERRORS-MEMBERSHIP-020 … AllowedRegistrationRoles whitelist is empty` |
| a Marketing template needs a notification tag the CLI cannot make | `sms template create --channel Marketing --tag offers` warns "nobody receives it"; the tag is made only with `norbix hub account notifications group/tag save` |
| a Marketing campaign never completes when a recipient blocks its topic (support case `sup_5ATA7PBtQDW5FqzHyKrFRp`) | a person with `blockedTags: {"Marketing": ["offers"]}` (Cloud → Membership → the person → Marketing preferences → "Offers for your pet" off) in an SMS campaign of the Marketing template tagged `offers` → the campaign stays `Pending, Started` with no messages (tried 4 times; with `blockAllMarketingMessages` instead it completes and marks them Blocked). So Pawbook uses block-all for "no" |
| a user with a blocked topic cannot be updated | `norbix users update <usr> --phone …` → "A temporary internal error occurred. Reference: ref_67d9b7c488ba" (again `ref_bc2811f3e05d`); works again after `blockedTags` is cleared |
| Cloud does not show "blocks all marketing" | Cloud → Membership → the person → Marketing preferences shows every topic switched on for a person with `blockAllMarketingMessages: true` |
| Cloud's user page shows no name or phone for users made by the CLI | `users register --first-name …` and `users update --phone …` fill the login's `generalInfo` (texts reach the phone); Cloud → Membership → the person shows First name, Last name and Phone empty (it reads the contact) |
| `scheduler runs` is empty | the task fired (workflow run source `scheduler`), Logs module on, `scheduler runs <tsk>` → `{"logsEnabled": true, "runs": []}` |
| a scheduler task by a service user needs an initiator | without `--initiator` → "User not specified" |
| `users register --service --with-permissions` refused | "--with-permissions works with --email, --phone or --user-name, not --service" |
| a field named `owner` is refused | `db schema create` → "…fields the platform already keeps in each record's _meta…: owner" |
| the boolean form widget is `boolean` | `checkbox` → "Visual schema violates meta-schema"; the widget list is not in `db schema rules` |

## Licence

MIT, see [LICENSE](LICENSE). Built from the Norbix admin starter
([norbix-code/admin](https://github.com/norbix-code/admin)); its notice is in
[NOTICE](NOTICE).
