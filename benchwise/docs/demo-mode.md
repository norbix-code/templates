# Demo mode

Benchwise also runs as a public live demo at `https://benchwise.norbix.io`.
It follows the pattern of the Pawbook pilot (`../pawbook/docs/demo-mode.md`);
this page says what Benchwise adds. Nothing here holds an id, a key or a
password.

A cloned Benchwise behaves as before: demo mode is off unless the server has
`DEMO_MODE=true`.

## What the visitor sees

The sign-in page shows a banner ("Live demo. Shared data goes back to its
starting state every night.") and the ways in:

| Button | What happens | Norbix role |
| --- | --- | --- |
| Look around | the server signs in as the shared viewer login: Hannah's candidates with the AI summaries, the projects, the interviews, the CVs | `demo-viewer` |
| Try as manager | the same, and Hannah's own decision and note on a candidate | `demo-manager` |
| Create your own account | not open (`DEMO_ALLOW_SIGN_UP=false`): see "Own scope" | – |
| The careers page | a visitor sends one of four **sample CVs** (made up, in `public/demo-cvs`) and watches the AI step read it | none: the server route sends it |

Inside the app a strip says which demo login is in use and that data resets
nightly. Social sign-in buttons say "Switched off in this demo."; every page
carries `noindex, nofollow` and `public/robots.txt` disallows everything.

## What Benchwise has that Pawbook does not

- **The AI step that reads CVs.** Every CV sent through the careers page
  starts the workflow "CV triage", whose AI step costs one model call (two
  when the first answer does not fit the JSON schema). One run measured on
  2026-12-02: about 1,500 input and 640 output tokens on `gpt-6.1-terra`
  (the price per token is the owner's provider contract). The demo caps it:
  `DEMO_AI_STEPS_PER_DAY` (10) CVs per visitor (network address) and
  `DEMO_AI_STEPS_TOTAL_PER_DAY` (100) for all visitors together, counted in
  the server's memory (`app/lib/demoLimits.ts`; a restart starts the day
  again). The demo logins themselves cannot start the workflow, and the
  manager cannot add an application (Norbix refuses both).
- **No visitor's own CV.** In demo mode the careers page takes no file: the
  visitor picks one of four sample candidates written for the demo. A shared
  demo must not hold a real person's CV, which anyone could then open, and
  which the AI step would send to the model provider. The manager login
  cannot upload either (no `files:create`).
- **Workflows that wait for a person.** A strong match parks the triage run
  for the project lead's answer. The demo logins cannot answer it (no
  `code:execute`): the leads are real logins of the project, not visitors.
  The nightly reset stops the runs that still wait.
- **Emails to project leads and candidates.** They go through the project's
  sandbox email integration ("Test Me"): kept in Norbix, delivered nowhere.
  Sample candidates and leads have example.com addresses. The demo logins
  cannot send anything themselves (no `email:create`).
- **Hannah's read-only AI access** (the "AI viewer" role) is not offered to
  visitors: an AI identity is made in Norbix Cloud by the account owner.

## Files

| File | What it does |
| --- | --- |
| `app/lib/demo.ts` | every `DEMO_*` setting; the demo logins; refuses a live payment key in demo mode |
| `app/lib/demoLimits.ts` | the AI-step counters of the demo careers page |
| `app/lib/demo.test.ts` | unit tests of both |
| `instrumentation.ts`, `instrumentation-node.ts` | at server start, in demo mode, a live payment key stops the server |
| `app/api/demo-login/route.ts` | `POST {who}`: signs in on the server with the env login, answers with the token only |
| `app/api/health/route.ts` | `GET` → `200 {"ok":true}`, never calls Norbix |
| `app/api/people/route.ts` | the names of HR and the leads, read with the server key for a signed-in caller, so no demo role lists users |
| `app/api/careers/route.ts` | in demo mode: a sample candidate only, under the day's limits |
| `app/api/benchwise-config/route.ts` | gives the pages the demo role ids and limits (no secret) |
| `app/layout.tsx` | in demo mode: `<meta name="benchwise-demo" content="on">` and the robots meta |
| `public/robots.txt`, `public/demo-cvs/` | no search engines; the four sample CVs |
| `src/features/auth/demoWaysIn.tsx`, `login.tsx` | the banner and the ways in; social buttons switched off |
| `src/components/layouts.tsx` | the in-app demo strip |
| `src/features/benchwise/hooks.ts` (`useWho`) | maps the demo roles to Hannah's pages, decisions only for the manager |
| `setup/norbix/roles/demo-viewer.json`, `demo-manager.json`, `demo-reset.json` | the roles and their policies, with a plain-words note each |
| `setup/seed.mjs --demo-users` | the two demo logins (no default role, random emails) and the reset key, written to `demo-deploy.env.local` |
| `setup/demo-snapshot.mjs` | `npm run demo:snapshot`: saves what the triage wrote for the 30 demo CVs to `demo-files/demo-state.json` |
| `setup/demo-reset.mjs` | `npm run reset -- --demo`: the nightly reset, through the SDK |
| `scripts/check-demo-access.mjs` | `npm run test:demo-access`: the live proof |
| `docs/demo-access-output.txt` | its last output |

Environment: see `.env.example` (section "Live demo").

## The roles

- **demo-viewer**: `database:read` on projects, candidates, applications and
  interviews; `files:read` (the CVs); `membership:readOwn`. Nothing else.
- **demo-manager**: the same, plus `database:update` on applications
  (Hannah's decision and note). No create, no delete, no upload, no users,
  no workflows, no email.
- **demo-reset** (service user "Demo reset", its own key): replaces the four
  collections' rows and the CV files, reads the users (to give each project
  its lead), cancels waiting triage runs.

## The proof

`npm run test:demo-access` signs in as both demo logins through the SDK and
tries each action (needs `PROJECT_ID` and the `DEMO_*` logins; without them it
prints `SKIPPED`). Every refusal is Norbix's own ("Caller is missing required
permission …"). Last run: `docs/demo-access-output.txt`.

| Login | Allowed | Refused by Norbix |
| --- | --- | --- |
| viewer | read; stays signed in when another visitor signs out | add a project, set Hannah's decision, delete, list users, send email, upload a CV, start the triage (AI step), answer a lead's proposal, change its profile |
| manager | read, set Hannah's decision | add a project, add an application, delete one, delete many, list users, invite a user, send email, upload a CV, start the triage, answer a lead's proposal, change its profile |

## The nightly reset

`npm run reset -- --demo` runs as the "Demo reset" service user with its own
key (`NORBIX_API_KEY`, or `DEMO_RESET_API_KEY`), through the SDK, with no
`.env.local` and no CLI sign-in. It cancels the triage runs still waiting for
a lead, deletes every row and CV file of the four collections, adds the four
projects (each with its lead), uploads the 30 made-up CVs again, and writes
back what the CV triage wrote for them on 2026-12-02 (`demo-files/demo-state.json`):
no AI step runs at night. Interviews get a fresh time (the second working day,
10:00 Amsterdam). Tested 2026-12-07 against the real project: 4 projects, 30
candidates, 30 applications with summaries, 13 interviews; no triage run
started.

The server runs it every night from a checkout with `npm ci`:
`PROJECT_ID=… FILES_INTEGRATION_ID=… TRIAGE_WORKFLOW_ID=… NORBIX_API_KEY=$DEMO_RESET_API_KEY npm run reset -- --demo`.

## Open gaps (Norbix)

- **A login can change its own password, whatever its role.** Same as in
  Pawbook: `npm run test:demo-access` reports it as `GAP (Norbix)`.
- Emptying a collection through the SDK needs `filter: '{}'` **and**
  `allRecords: true` together; either alone is refused with a different
  message.

## Own scope for visitors who sign up (not open yet)

For Benchwise, a visitor's own scope would mean: their own upcoming projects
and the applications sent to them, which the shared logins must not read.
Norbix's "own data" actions give a login its own rows, but a full read
(`database:read`) reads every row, and the triage workflow writes as a service
user, so the applications it makes for a visitor's project would not be the
visitor's own. The options are those of Pawbook (own collections for
visitors, an own-only app, or a Norbix policy that limits `database:read`),
plus one for Benchwise: the workflow would have to hand each application to
the project's owner (it cannot set a record owner today). Until the owner
chooses, `DEMO_ALLOW_SIGN_UP=false`.
