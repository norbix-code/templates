# Demo mode: Stagecall's live demo

Stagecall runs as a public live demo at `https://stagecall.norbix.io`. It
follows the pattern Pawbook proved (`pawbook/docs/demo-mode.md`); this page
says what Stagecall built and what it adds (tickets, workflows that wait for a
person, webhooks, the scheduler, emails). Nothing here holds an id, a key or a
password.

A cloned template behaves as before: demo mode is off unless the server has
`DEMO_MODE=true`.

## What the visitor sees

The sign-in page shows a banner ("Live demo. Shared data goes back to its
starting state every night.") and the ways in:

| Button | What happens | Norbix role |
| --- | --- | --- |
| Look around | the server signs in as the shared viewer login: every organiser page, no buttons that change anything | `demo-viewer` |
| Try as manager | the server signs in as the shared manager login: Accept / Decline proposals, place and move talks, sell a ticket at the desk | `demo-manager` |
| Create your own account | "not open yet" (`DEMO_ALLOW_SIGN_UP=false`); public sign-up is off in Norbix too (`PUBLIC_SIGN_UP=false`) | – |

![The demo sign-in](images/demo-sign-in.png)

Inside the app a strip says which demo login is in use and that data resets
nightly. Also in demo mode:

- **Tickets are imitated.** The manager's **Sell a ticket** (and an
  attendee's **Buy ticket**) reserves the ticket and marks it paid at once: no
  payment provider, no key, no money. One line under the button says "Demo: no
  money moves. Buying marks the ticket paid right away." The change to paid
  starts the workflow **Ticket sold**, so the volunteers' chat gets the sale,
  the same as after a real Stripe payment. The Stripe Payment Link flow stays
  in the code for a cloned Stagecall.
  ![Sell a ticket in the demo](images/demo-sell-ticket.png)

- **Emails stay in the sandbox.** The workflows send through the project's
  default email integration, the sandbox "Test Me", which delivers nothing.
  No demo login may start an email campaign itself.
- **No search engines.** `public/robots.txt` disallows everything (always), and
  in demo mode every page carries `<meta name="robots" content="noindex, nofollow">`.
- **No social sign-in.** The buttons may show; in demo mode pressing one only
  says "Switched off in this demo."
- **The server refuses to start** in demo mode with a live Stripe key or a live
  Stripe Payment Link (`instrumentation-node.ts`, `app/lib/demo.ts`).

Buttons a role may not use are hidden, but that is a courtesy: **Norbix
refuses the action itself**, and `npm run test:demo-access` proves it.

## Files

| File | What it does |
| --- | --- |
| `app/lib/demo.ts` (+ test) | every `DEMO_*` setting; the demo logins; `paymentsMode()` (imitated in the demo); refuses live payment settings in demo mode |
| `instrumentation.ts`, `instrumentation-node.ts` | at server start: a live payment setting in demo mode stops the server |
| `app/api/demo-login/route.ts` | `POST {who: 'viewer'\|'manager'}`: signs in on the server with the env login, answers with the session token only |
| `app/api/health/route.ts` | `GET` → `200 {"ok":true}`, never calls Norbix |
| `app/api/stagecall-config/route.ts` | the demo settings, the demo role ids and the payment mode (no secrets) |
| `app/layout.tsx` | in demo mode: `<meta name="stagecall-demo" content="on">` and the robots meta |
| `public/robots.txt` | `User-agent: *` / `Disallow: /` |
| `src/features/auth/demoWaysIn.tsx` | the banner and the ways in |
| `src/features/auth/login.tsx` | the demo panel, the switched-off social buttons, no "Create account" link in demo mode |
| `src/components/layouts.tsx` | the in-app demo strip |
| `src/features/conference/hooks/useWho.ts` | the demo logins see the organiser's pages; `can` says which buttons |
| `src/features/conference/api/conferenceApi.ts` | `buyTicket`: reserved, or paid at once when imitated |
| `src/features/conference/pages/TicketsPage.tsx` | the manager's **Sell a ticket** in the demo |
| `setup/norbix/roles/demo-viewer.json`, `demo-manager.json`, `demo-reset.json` | the three roles and their policies, with a plain-words note each |
| `setup/norbix/workflows/proposal-review.yaml` | the review's wait may be answered by the organiser or `role:demo-manager` |
| `setup/seed.mjs --demo-users` | makes the two demo logins (no default role, random emails); their passwords go to `demo-deploy.env.local` only |
| `setup/reset.mjs --demo` | the nightly reset, through the SDK with the "Demo reset" key |
| `setup/lib/store.mjs` | the CLI, or the SDK when `NORBIX_API_KEY` is set |
| `scripts/check-demo-access.mjs` | `npm run test:demo-access`: the live proof (output: `docs/demo-access-proof.txt`) |
| `demo-deploy.env.local` | git-ignored: the hosted demo's values for the server secret |

## Environment

| Name | Default | Meaning |
| --- | --- | --- |
| `DEMO_MODE` | off | `true` only on the hosted demo |
| `DEMO_VIEWER_EMAIL`, `DEMO_VIEWER_PASSWORD` | – | the shared viewer login (server only) |
| `DEMO_MANAGER_EMAIL`, `DEMO_MANAGER_PASSWORD` | – | the shared manager login (server only) |
| `DEMO_VIEWER_ROLE_ID`, `DEMO_MANAGER_ROLE_ID` | – | written by `npm run setup` |
| `DEMO_ALLOW_SIGN_UP` | `false` | the third way in |
| `PUBLIC_SIGN_UP` | on | `false` turns public sign-up off in Norbix (`npm run setup`) |
| `DEMO_AI_STEPS_PER_DAY`, `DEMO_MAX_FILES_PER_USER`, `DEMO_MAX_FILE_MB` | 10, 20, 5 | the shared limits (Stagecall has no AI step; the demo logins cannot upload) |
| `EXTRA_ORIGINS` | – | more addresses (comma list) `npm run setup` allows as origins |
| `DEMO_RESET_API_KEY`, `NORBIX_API_KEY` | – | the "Demo reset" service user's key, for the nightly reset |
| `PORT` | `3000` in the image | the server's port |

## The roles

- **demo-viewer**: `database:read` on the six collections, `files:read` (the
  slides), `membership:readOwn`. Nothing else.
- **demo-manager**: `database:read`, `create`, `update` on the six collections
  (no `delete`), `files:read`, `code:read` and `code:execute` on workflows (to
  answer the review's wait), `membership:readOwn`. No upload, no users, no
  settings, no email campaign.
- **demo-reset** (a service user, its own key): `database:read`, `create`,
  `update`, `delete` on the six collections, `code:read` and `code:execute` on
  workflows (to stop the review runs that still wait). No users, no settings.

## What was hard

1. **Answering a review.** The review's wait names the organiser. The demo
   manager is added as `role:demo-manager` (a rule judged when the answer
   comes); one answer decides. Answering needs `code:execute` on the workflow.
2. **The default role and lockout** (as Pawbook): the demo logins are made with
   `--skip-default-role`, with random emails that live only in the server's env.
3. **Sign-out, then another demo login in the same tab.** The starter's
   sign-out emptied redux-persist's own record, so the next sign-in was not
   saved and was lost on the next page load. Fixed in `src/app/store.ts`
   (test: `src/app/store.test.ts`).
4. **Sign-up.** "Create your own account" off in the app is not enough: Norbix
   would still let anyone register through the API and get the Attendee role,
   which reads the programme. `PUBLIC_SIGN_UP=false` turns it off in Norbix,
   and the proof checks it.
5. **The nightly reset** runs with a project key only, so it talks to Norbix
   through the SDK (`setup/lib/store.mjs`). It changes no login: the demo
   speakers' talks get no owner. The server runs, every night, from a
   checkout with `npm ci`:
   `PROJECT_ID=… NORBIX_API_KEY=$DEMO_RESET_API_KEY REVIEW_WORKFLOW_ID=… npm run reset -- --demo`.

## The proof

`npm run test:demo-access` signs in as both demo logins through the SDK and
tries each action. It needs `PROJECT_ID` and the `DEMO_*` logins; without them
it prints `SKIPPED`. Every refusal comes from Norbix ("Caller is missing
required permission …"). The manager's writes go to an attendee and a talk it
adds itself ("… (demo test)"), which the nightly reset removes. The output of
2026-12-07 is in `docs/demo-access-proof.txt`.

| Login | Allowed | Refused by Norbix |
| --- | --- | --- |
| no login | – | sign up |
| viewer | read; stays signed in when another visitor signs out | add, change, delete, answer a review, list users, start an email campaign, upload, change its own profile (its password: see "Open gaps") |
| manager | read, add, edit, send a proposal, answer a review | delete one, delete many, list users, invite a user, start an email campaign, upload, change its own profile |

## Open gaps (Norbix)

- **A login can change its own password, whatever its role** (as Pawbook found):
  a visitor could take a shared demo login over until it is made again.
  `npm run test:demo-access` reports it as `GAP (Norbix)`.
- **Email "only to the signed-in user's own address"** cannot be a policy: the
  workflows email speakers and attendees whose addresses the manager may type.
  In the demo they go to the sandbox, which delivers nothing.

## Own scope for visitors who sign up (not open)

What it would mean for Stagecall:

- **Attendee**: a visitor buys their own ticket and keeps their own room plan
  (their own `attendees` and `tickets` rows, "own data"), while reading the
  shared programme. But the organiser pages (Tickets, the shared logins) read
  every ticket, so they would see every visitor's name and email.
- **Speaker**: a visitor sends their own proposal with slides (their own
  `speakers` and `talks` rows); but `talks` is the programme everyone reads, so
  every visitor's proposal (and email) would show to all, and the review
  emails would go to addresses visitors type.
- Cleanly it needs own collections for visitors (or a Norbix policy that limits
  `database:read` to shared rows and the caller's own) and an upload limit per
  visitor; until the owner chooses, sign-up stays off.
