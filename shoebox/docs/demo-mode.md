# Demo mode (the live demo at shoebox.norbix.io)

The hosted live demo runs this app with `DEMO_MODE=true`. A cloned Shoebox has
it off and behaves as before. The pattern is the same as Pawbook's (the pilot);
this page says what is Shoebox's own. Nothing here holds an id, a key or a
password.

## What the visitor sees

The sign-in page shows "Live demo. Shared data goes back to its starting state
every night." and three ways in:

| Button | What happens | Norbix role |
| --- | --- | --- |
| Look around | the server signs in as the shared viewer login | `demo-viewer` |
| Try as manager | the server signs in as the shared manager login: you work as Mia | `demo-manager` |
| Create your own account | not open yet (`DEMO_ALLOW_SIGN_UP=false`) | see "Own scope" |

Both demo logins see Mia's office: every client's invoices by client and
month, the bank statements, the clients list and the export. A strip on every
page says which demo login is in use. The social sign-in buttons show, but
pressing one only says "Switched off in this demo." No search engine lists the
demo: `public/robots.txt` disallows everything, and every page carries
`noindex, nofollow`.

## What each demo login may do (Norbix policies, not hidden buttons)

| | Look around (`demo-viewer`) | Try as manager (`demo-manager`) |
| --- | --- | --- |
| Read invoices, statements, clients, profiles, categories, open files | yes | yes |
| Write a message on an invoice or a statement | no | yes |
| Confirm or link a bank line, ask for an invoice | no | yes |
| Approve / Send back the invoice that waits for Mia | no | yes, through the app's server (`app/api/decide`): the run records it as an override with the reason "Live demo" |
| Send a file in (starts an AI reading) | no | no |
| Run a workflow by hand | no | no |
| Delete anything | no | no |
| Add a client, invite a user, list users | no | no |
| Change its own profile or settings | no | no |

The buttons a login may not use are hidden, but that is a courtesy: Norbix
refuses the action itself. `npm run test:demo-access` signs in as both demo
logins through the SDK and tries each row against the live project.

**Why Approve goes through the server.** In Norbix, answering a waiting run
from the browser (by its key) needs `code:execute` on the workflow, and the
same right also starts the workflow by hand: the first test run showed the
demo manager could start "Invoice inbox". So the demo-manager role has no
`code:execute`. Its Approve / Send back calls `app/api/decide`, which checks
that the caller's token is the demo-manager login, finds the waiting run with
the server's key (role "Shoebox app server": `code:read` and Norbix's
"override a waiting approval") and answers it by the run's id. Mia answers
from her own browser as before.

### Proven on 2026-12-07 (live project)

`npm run test:demo-access` (ids shortened):

```text
— demo-viewer: reads, changes nothing
PASS  reads invoices: allowed
PASS  reads the clients list: allowed
PASS  sends an invoice in (an AI reading): refused  (missing 'database:create on database:collection:inbox_invoices')
PASS  writes on an invoice: refused  (missing 'database:update …')
PASS  deletes an invoice: refused  (missing 'database:delete …')
PASS  answers Mia's waiting invoice: refused  (missing 'code:execute on …:code:workflow:wf_…')
PASS  runs the AI reading by hand: refused  (missing 'code:execute …')
PASS  lists the users: refused  (missing 'membership:read …')
PASS  sends an email: refused  (missing 'email:read …')
PASS  uploads a file: refused  (missing 'files:create on files:file:all')
PASS  stays signed in when another visitor signs out the way the app does: allowed
PASS  changes its own profile: refused  (missing 'membership:update on membership:user:usr_…')

— demo-manager: works as Mia; deletes, uploads, invites and lists nothing
PASS  reads invoices: allowed
PASS  writes on an invoice (a field set to the value it has): allowed
PASS  answers Mia's waiting invoice: refused  (missing 'code:execute …'; it answers through app/api/decide)
PASS  sends an invoice in (an AI reading): refused  (missing 'database:create …')
PASS  runs the AI reading by hand: refused  (missing 'code:execute …')
PASS  deletes an invoice: refused  (missing 'database:delete …')
PASS  deletes many invoices by filter: refused  (missing 'database:delete …')
PASS  adds a client: refused  (missing 'database:create on database:collection:office_clients')
PASS  lists the users: refused  (missing 'membership:read …')
PASS  invites a user: refused  (missing 'membership:create …')
PASS  sends an email: refused  (missing 'email:read …')
PASS  uploads a file: refused  (missing 'files:create …')
PASS  changes its own profile: refused  (missing 'membership:update …')

— a shared login's password
GAP (Norbix)  demo-viewer changes its own password: allowed.

All checks passed. 1 known Norbix gap(s) reported above.
```

Also walked in a browser against the Docker image run with the hosted
settings file (`DEMO_MODE=true`):

- Look around: Mia's office, no Approve / Send back, no invite form, the
  Clients page shows "Joined" for each client (through `/api/client-logins`).
- Try as manager: Approve on the invoice that waited for Mia answered `200`
  through `/api/decide`; the run's wait step records `override: true`, the
  app's key and the reason; the invoice moved to Processed.
- `npm run reset -- --demo` then sent that invoice in again (one AI reading),
  it waited for Mia again, the row kept Marcus as its owner, and a second
  `--dry-run` found 0 rows to change.

Emails: the manager's messages and answers start the workflows' emails (to the
client, to Mia). The workflows send through the sandbox integration ("Test
Me"): every email is made and listed in Norbix Cloud, none leaves Norbix, and
every address in the demo is an `example` address anyway.

## The AI reading in the demo

Sending a file in is what starts the AI reading (workflow "Invoice inbox").
**The demo manager may not send files**: its role has no upload and may not
add an invoice row. Why:

- the shared office must stay as the demo shows it (a visitor's file would sit
  in everybody's inbox until the night);
- a public upload is open to anything (other people's documents, abuse), and
  the reading sends the file to an AI model;
- every reading costs: one run on gpt-6.1-terra used 1,167 input and 259
  output tokens (plus about 40 seconds). With uploads open, the cost would grow
  with the number of visitors.

So no visitor starts a reading. The only reading in the demo is the nightly
reset's, when the invoice that waits for Mia no longer waits: a visitor
answered it, or its wait ran out (the workflow sends it back to the client
after seven days, so about once a week even with no visitor). One reading a
night at most. `DEMO_AI_STEPS_PER_DAY` (10) and the file limits
are kept as settings for an own-account way in later.

## Files

| File | What it does |
| --- | --- |
| `app/lib/demo.ts` | reads every `DEMO_*` setting; the demo logins; refuses a live payment key in demo mode (shared rule; Shoebox has no payments) |
| `instrumentation.ts`, `instrumentation-node.ts` | the start check |
| `app/api/demo-login/route.ts` | `POST {who}`: signs in on the server with the env login, answers with the session token only |
| `app/api/health/route.ts` | `GET` → `200 {"ok":true}`, never calls Norbix |
| `app/api/decide/route.ts` | the demo manager's Approve / Send back: checks the caller is the demo-manager login, answers the waiting run by its id with the server key |
| `app/api/client-logins/route.ts` | for the demo logins: whether each of Mia's clients has joined, read with the server key, so no demo login lists users (Mia reads them herself) |
| `app/api/inbox-config/route.ts` | the demo role ids and limits (no secrets) |
| `app/layout.tsx` | in demo mode: `<meta name="shoebox-demo" content="on">` and robots `noindex, nofollow` |
| `src/features/auth/demoWaysIn.tsx` | the banner and the three ways in |
| `src/components/layouts.tsx` | the in-app demo strip |
| `src/features/inbox/hooks/useWho.ts` | demo roles → Mia's office, with `can` (what each page offers) |
| `setup/norbix/roles/demo-viewer.json`, `demo-manager.json`, `demo-reset.json`, `app-server.json` | the roles and policies, with a plain-words note each |
| `setup/norbix/schemas/demo_baseline.json` | the nightly reset's saved starting state |
| `setup/seed.mjs --demo-users` | makes the two demo logins and writes `demo-deploy.env.local` |
| `setup/demo-reset.mjs` | `npm run reset -- --demo` and `--save-baseline` |
| `scripts/check-demo-access.mjs` | `npm run test:demo-access`: the live proof |
| `demo-deploy.env.local` | git-ignored: the hosted demo's values for the server secret |

## Setting the demo up

1. `.env`: `EXTRA_ORIGINS=https://shoebox.norbix.io` (and `FILES_BUCKET`,
   `AWS_PROFILE` for the bucket's CORS); then `npm run setup`. It makes the
   demo roles, the "Demo reset" service user, the `demo_baseline` collection,
   adds the address to the allowed origins and the bucket's CORS, and gives
   the app's service user the role "Shoebox app server".
2. `npm run seed -- --demo-users`: the two demo logins (random emails, no
   default role), written with the other server settings to
   `demo-deploy.env.local`.
3. Issue a key for "Demo reset" (Norbix Cloud, or
   `norbix users api-keys issue <usr_…> --name "Demo reset"`) and put it in
   `demo-deploy.env.local` as `DEMO_RESET_API_KEY`.
4. On the clean demo: `node --env-file=demo-deploy.env.local setup/reset.mjs --demo --save-baseline`.
5. `npm run test:demo-access` (it reads `demo-deploy.env.local` itself); keep its output.

The seed's passwords have no `#`, `$`, quotes or spaces: env loaders (Node's
`--env-file`, many hosts) read `#` as the start of a comment and would cut
the password there.

## The nightly reset

`npm run reset -- --demo` runs with `DEMO_RESET_API_KEY` (or `NORBIX_API_KEY`) = the "Demo reset" key; it refuses the app's `API_KEY`
and no other local file. For every shared invoice and statement it writes the
row back as the baseline says (only rows that changed). The invoice that waited
for Mia is checked against its workflow run: when a visitor answered it, the
row is removed and its file sent in again, so the workflow reads it (one AI
call) and waits for Mia again; the baseline then names the new row. Users are
never touched.

## Own scope for visitors who sign up (not open yet)

Shoebox's data is already split by owner: a client's invoices, statements and
profile are their own records (`readOwn` / `createAsUser`), and only Mia reads
everyone's. Giving a visitor their own scope would mean: a visitor is a
client of a demo Mia, sends their own files (each one an AI reading, so the
daily cap would apply) and sees only their own inbox. What Norbix cannot
express yet is a visitor who also reads the shared office but not other
visitors' rows, because `database:read` reads every row; and the shared demo
logins would see every visitor's invoices. The options are the same as
Pawbook's: own collections for visitors, an own inbox only (no shared office),
or a Norbix policy that limits `read` to rows without an owner or the caller's.

## Open gaps (Norbix)

- A login can change its own password, whatever its role (found in Pawbook;
  `npm run test:demo-access` reports it as `GAP (Norbix)`).
- One right, two powers: `code:execute` on a workflow both answers a waiting
  run by its key and starts the workflow by hand. A login that should only
  answer an approval cannot be given the first without the second.
- Resume by key ignores the override right: `resumeCodeWorkflowRunByKey` from
  a caller with `membership:overrideApproval` answers `403 Only an assignee of
  step 'waitForMia' may resume run 'wfr_…'` (`CM-ERRORS-WORKFLOWS-018`); the
  same caller with `resumeCodeWorkflowRun` (by run id) is let through. In the
  gateway, `ResumeByKeyAsync` calls `ResumeAsync` without the `overridden`
  flag.
- A service user's key with only "Admin Portal Manager" cannot read the
  collections (`database:read` refused), so the reset has its own key and
  role.
