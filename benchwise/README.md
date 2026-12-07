# Benchwise

## What it is

Benchwise is a small HR triage for a software company that hires for projects.
Candidates send a CV through a public careers page; project leads describe what
is coming (skills, start dates). Every CV starts a Norbix workflow: an AI model
reads it against the upcoming projects and writes a short summary, the fit per
project and what is missing; the candidate gets a thank-you at once. For a
strong match it proposes an interview time to the project lead, one click
confirms it, and the candidate gets the invitation and, the day before, a
reminder. The HR person can ask her own AI tool "who do we have for this
project?" and it answers from her Benchwise data, read-only.

It is for one HR person at a company of 40 to 100 people, and an example of
what you can build on [Norbix](https://norbix.ai): a working proof of concept,
not a finished product. Everyone in the demo (Hannah from HR at "Lindeboom
Software", the leads, the 30 candidates) is made up.

**The AI only summarises and suggests.** It never rejects or chooses anybody:
the workflow sets no decision, the HR decision is set only by a person, and
every screen with an AI summary says so.

![The careers page](docs/images/02-careers-filled.png)

## Live demo

<https://benchwise.norbix.io> will run this app with demo mode on
(`DEMO_MODE=true`); it is not deployed yet. The shared data goes back to its
starting state every night.

| Way in | What you may do |
| --- | --- |
| **Look around** | see Hannah's candidates with the AI summaries, the projects and the interviews, open the CVs; change nothing |
| **Try as manager** | the same, and set Hannah's decision and note on a candidate; nothing can be deleted, uploaded or sent |
| **Create your own account** | not open yet (see [docs/demo-mode.md](docs/demo-mode.md), "Own scope") |
| **The careers page** | send one of four made-up sample CVs and watch the AI step read it (at most 10 per visitor and 100 in all per day: every CV is one AI model call) |

The limits are Norbix roles and policies (`setup/norbix/roles/demo-viewer.json`,
`demo-manager.json`), not hidden buttons: `npm run test:demo-access` signs in
as each demo login and shows that Norbix refuses the rest. A visitor cannot
upload a CV of their own, so no real person's CV reaches the shared demo.
Emails go to the sandbox only, the demo logins' passwords stay on the server,
social sign-in shows as an example and is switched off, and no search engine
lists the site (`robots.txt`, `noindex`). How it is built:
[docs/demo-mode.md](docs/demo-mode.md).

## Run it with your AI tool

1. **Create a project in Norbix** ([cloud.norbix.ai](https://cloud.norbix.ai))
   and connect your AI tool to it: Project → Integrations → **Connect your AI**,
   copy the prompt into your AI tool.
2. **Point your AI tool at this repo**:

   ```text
   Clone https://github.com/norbix-code/templates, work in its `benchwise` folder, read benchwise/README.md and benchwise/setup/README.md, and set this project up in my Norbix project <project id>. Ask me before you create test users or connect anything that costs money.
   ```

3. **What the AI will do and ask you.** It signs in to your project with the
   Norbix CLI (you open one link), writes `.env.local`, shows you what
   `npm run setup -- --dry-run` would create, then creates it: the four
   collections, five roles with their permissions, two service users, four
   email templates, three workflows and an hourly Scheduler task. It will ask
   you:
   - to connect **file storage** for the CVs (your own cloud account; a keyless
     S3 bucket is described),
   - to add an **AI model** key in Norbix Cloud yourself (every CV is one
     model call),
   - whether to create **test logins** (Hannah and three project leads) and
     whether to send the 30 demo CVs.

   The steps it follows are in [setup/README.md](setup/README.md).

## Run it yourself

Prerequisites: Node.js 22.12 or newer, the Norbix CLI
(`npm install -g @norbix.ai/cli`), a Norbix project, and for the triage a file
storage and an AI model integration in it
([setup/norbix/integrations.md](setup/norbix/integrations.md)).

```bash
npm install
```

```bash
cp .env.example .env.local
```

Put your `PROJECT_ID` and `NORBIX_REGION` in `.env.local`, sign in with
`norbix login --project <id> --region <region>`, then:

```bash
npm run setup
```

```bash
npm run seed -- --with-users
```

(leave out `--with-users` if you do not want the four test logins)

```bash
npm run dev
```

Open <http://localhost:3214/careers> (public) and <http://localhost:3214>
(sign in). To fill the candidate list with the 30 demo CVs (30 AI model calls),
with the app running: `npm run seed -- --cvs`. Back to a clean demo:
`npm run reset`.

With Docker (after `npm run setup`, which writes `.env.local`):

```bash
docker compose up --build
```

## Deploy

- **Build the image:** `docker build -t benchwise .` (Next.js standalone,
  non-root user, port 3214).
- **Environment:** `PROJECT_ID`, `API_KEY`, `FILES_INTEGRATION_ID`,
  `TRIAGE_WORKFLOW_ID`, `HR_ROLE_ID`, `LEAD_ROLE_ID` (all in your `.env.local`
  after `npm run setup`; see [.env.example](.env.example)). `API_KEY` is the
  service user's key: keep it in your platform's secret store.
- **Where:** any container platform (AWS ECS / App Runner, Azure Container
  Apps, Google Cloud Run, Fly.io, a VM with Docker).
- **In Norbix**, once it has its address: set it as the portal address (email
  links open it), `APP_URL=https://… npm run setup` does that; add it to the
  allowed origins (Project → Settings → CORS); and add it to your storage
  bucket's CORS rules.

## Use it

Step by step, with screenshots: [docs/how-to-use.md](docs/how-to-use.md).

Test logins (only if you created them with `npm run seed -- --with-users`):
the emails and the password are in `demo-logins.local`, which git ignores.

| Who | Role | Sees |
| --- | --- | --- |
| Hannah Visser | HR | every candidate, project and interview; her own decision per candidate |
| Joost Bakker | Project lead | Mobile banking onboarding, Loyalty web shop |
| Priya Raman | Project lead | Hospital rota planner |
| Michael Turner | Project lead | Freight data platform |

**Hannah's own AI tool, read-only.** Her AI tool signs in to Norbix the way
any AI tool does (Norbix Cloud → Connect your AI: `norbix login`, or MCP with
OAuth). On the approval page she ticks only the Benchwise role **AI viewer**
(read on the four collections, nothing else), then renames the login under
Connect your AI, e.g. "Hannah's AI (read-only)". Then she asks:

> Who do we have for the Mobile banking onboarding project? Look in Benchwise:
> the applications with that project as best fit, strongest first, with the
> summary and what is missing.

A real answer, and how it was made: [docs/hannah-asks-her-ai.md](docs/hannah-asks-her-ai.md).
(On 2026-12-02 the AI tools answered through the Norbix CLI; through the MCP
endpoint the same read answered 500, see below.)

## How it works

The details: [docs/how-it-works.md](docs/how-it-works.md).

| Need | Norbix module |
| --- | --- |
| Sign-in, roles (HR, project lead) | Membership |
| Projects, candidates, applications, interviews | Database |
| Who may read and write what | Membership roles and policies |
| The CV files | Files (your bucket, connected keyless) |
| Every CV starts a process | Workflows: **CV triage** |
| Reading a CV against the projects | the workflow's AI step, answer checked against a JSON schema |
| The lead's one-click confirm | the workflow's approval wait |
| Thank-you, proposal, invitation, reminder | Email templates |
| A reminder the day before | Scheduler: **Interview reminders** |
| Asking your own AI about your data | Norbix MCP, read-only role |

The app (Next.js, React, Redux Toolkit with `@norbix.ai/react-redux`,
`@norbix.ai/ts`, Tailwind CSS, Headless UI) is the
[Norbix admin starter](https://github.com/norbix-code/admin) with the Benchwise
pages in `src/features/benchwise/` and two server routes: `app/api/careers`
(a candidate never signs in) and `app/api/lead/candidates` (a lead sees only
the candidates matched to their own projects, which Norbix policies cannot
express by themselves).

## Change it

The Norbix side is files in [setup/norbix/](setup/norbix); change them and run
`npm run setup` again (it updates by name, safe to repeat). Or ask your AI
tool to make the change there.

| To change | Edit | Then |
| --- | --- | --- |
| A field | `setup/norbix/schemas/<collection>.json` (schema, form, list columns) and `src/features/benchwise/types.ts` | `npm run setup` |
| Who may do what | `setup/norbix/roles/<role>.json` | `npm run setup` |
| An email | `setup/norbix/templates/*.mjml`, subjects in `templates.json` | `npm run setup` |
| A workflow step, the AI prompt | `setup/norbix/workflows/*.yaml`, sandbox code in `workflows/code/` | `npm run setup` |
| The reminder time | `setup/norbix/scheduler/interview-reminders.json` | `npm run setup` |
| A screen or a sentence | `src/features/benchwise/pages/`, `text.ts` | `npm run dev` |
| The demo people | `demo-files/_source/people.py` | `python3 demo-files/_source/make_cvs.py` |

Checks: `npm run lint`, `npm run format:check`, `npm run typecheck`,
`npm test`, `npm run test:e2e` (browser tests against a fake Norbix host).

## What is real and what is not

| Part | Real? |
| --- | --- |
| Sign-in, roles, permissions | real (Norbix Membership) |
| Careers page, CV storage | real: Norbix Files in your own bucket |
| A lead sees only their matched candidates | real, checked on the app's server with the lead's own token |
| AI summary and fit | real, with your AI model integration; without one the triage workflow is not created and CVs stay "Received" |
| Emails | real, through the sandbox "Test Me" by default: kept in Norbix Cloud (Emails → Campaigns → Preview in browser), delivered nowhere. Connect a real provider to send them |
| One-click confirm | real: the email link opens a Norbix page with one Approve button |
| Proposed interview time | simple: the second working day after the CV, 10:00 Amsterdam time; no calendar, and two strong matches on one day get the same time |
| Reminders | real: hourly Scheduler task |
| People, companies, projects, CVs | made up (`demo-files/_source/`), example.com addresses |

Norbix gaps found while building it (2026-12-02):

- A workflow with an AI step cannot be saved, even as a draft, before the
  project has an AI model integration (`CM-ERRORS-WORKFLOWS-026`).
- The MCP endpoint (`/v3/account/mcp`) answered 500
  (`CM-ERRORS-INFRA-NORBIX-001`) to `find_records` in this project for every
  login tried (a project service user's key, a read-only AI service user); the
  same tool through the CLI (`/v3/account/ai/tools/find_records`) works.
  Reported.
- The CLI keeps one sign-in per hub and project, not per profile: signing in a
  second identity for the same project replaces the first one.
- Norbix policies cannot say "the records linked to my projects"; Benchwise
  answers the lead's view on its own server.
- A workflow cannot set a record's owner; `norbix scheduler save` makes only
  email tasks (`save_scheduler_task` with `WorkflowCall` makes the reminder
  task).
- A user's first name was empty in an email's user tokens although the login
  has one.

## Licence

MIT, like the Norbix admin starter it is built from (see [NOTICE](NOTICE)).
