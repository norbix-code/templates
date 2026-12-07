# Demo mode: the pattern

Pawbook is the pilot for the hosted live demos (`https://<name>.norbix.io`).
This page says exactly what was built, so another template can do the same
without guessing. Nothing here holds an id, a key or a password.

A cloned template behaves as before: demo mode is off unless the server has
`DEMO_MODE=true`.

## What the visitor sees

The sign-in page shows a banner ("Live demo. Shared data goes back to its
starting state every night.") and three ways in:

| Button | What happens | Norbix role |
| --- | --- | --- |
| Look around | the server signs in as the shared viewer login | `demo-viewer` |
| Try as manager | the server signs in as the shared manager login | `demo-manager` |
| Create your own account | opens sign-up, only when `DEMO_ALLOW_SIGN_UP=true` | not open yet: see "Own scope" |

Inside the app a strip says which demo login is in use and that data resets
nightly. Buttons a role may not use are hidden, but that is only a courtesy:
**Norbix refuses the action itself**, and a test proves it.

## Files

| File | What it does |
| --- | --- |
| `app/lib/demo.ts` | reads every `DEMO_*` setting; the demo logins; refuses a live payment key in demo mode |
| `app/lib/demo.test.ts` | unit tests of the settings |
| `instrumentation.ts` | runs at server start: in demo mode a live payment key stops the server |
| `app/api/demo-login/route.ts` | `POST {who: 'viewer'\|'manager'}`: signs in on the server with the env login, answers with the session token only |
| `app/api/health/route.ts` | `GET` → `200 {"ok":true}`, never calls Norbix |
| `app/api/people/route.ts` | staff names and owners' offers answers, read with the server key for a signed-in caller, so no demo role needs to list users |
| `app/api/clinic-config/route.ts` | gives the pages the demo role ids and the limits (no secrets) |
| `app/layout.tsx` | writes `<meta name="pawbook-demo" content="on">` in demo mode |
| `src/features/auth/demoWaysIn.tsx` | the banner and the three ways in (shown only with that meta tag) |
| `src/components/layouts.tsx` | the in-app demo strip |
| `src/features/clinic/hooks/useWho.ts` | maps roles to `can` (what each page offers) |
| `setup/norbix/roles/demo-viewer.json`, `demo-manager.json` | the two roles and their policies, with a plain-words note each |
| `setup/seed.mjs` | `--demo-users` makes the two demo logins (no default role) and writes their passwords to `demo-deploy.env.local` |
| `setup/reset.mjs` | `npm run reset -- --demo`: replaces the shared rows only |
| `scripts/check-demo-access.mjs` | `npm run test:demo-access`: the live proof (below) |
| `demo-deploy.env.local` | git-ignored: the hosted demo's values for the server secret |

## Environment

| Name | Default | Meaning |
| --- | --- | --- |
| `DEMO_MODE` | off | `true` only on the hosted demo |
| `DEMO_VIEWER_EMAIL`, `DEMO_VIEWER_PASSWORD` | – | the shared viewer login (server only) |
| `DEMO_MANAGER_EMAIL`, `DEMO_MANAGER_PASSWORD` | – | the shared manager login (server only) |
| `DEMO_VIEWER_ROLE_ID`, `DEMO_MANAGER_ROLE_ID` | – | written by `npm run setup` |
| `DEMO_ALLOW_SIGN_UP` | `false` | the third way in |
| `DEMO_AI_STEPS_PER_DAY` | `10` | AI steps per visitor per day (Pawbook has no AI step) |
| `DEMO_MAX_FILES_PER_USER` | `20` | files a visitor may add |
| `DEMO_MAX_FILE_MB` | `5` | the largest file |
| `EXTRA_ORIGINS` | – | more addresses (comma list): Norbix allowed origins and bucket CORS |
| `PORT` | `3000` in the image | the server's port |

## The roles

- **demo-viewer**: `database:read` on the app's collections, `files:read`,
  `membership:readOwn` (its own profile, so the app knows who it is). Nothing
  else.
- **demo-manager**: `database:read`, `create`, `update` on the app's
  collections (no `delete`), `files:read`, `membership:readOwn`. No upload, no
  users, no settings, no SMS or email.

Three things that were hard, and how they were solved:

1. **The default role.** Norbix gives every new login the "Authenticated"
   role, whose "own data" policies let a login upload files, write its own
   records and change its own profile (so a visitor could change the shared
   password). The demo logins are made with `--skip-default-role`; their
   policies hold `membership:readOwn` only.
2. **Listing users.** Reading staff names or anyone's preferences through the
   SDK needs `membership:read` on every user, which would show every visitor's
   email. A small server route (`/api/people`) reads them with the server key
   for a signed-in caller and answers for the app's own people only.
3. **Sending.** A campaign to people needs `membership:read` on every user
   (Norbix checks it). So the demo manager sends nothing; "never to a real
   address" holds by policy.

## The proof

`npm run test:demo-access` signs in as both demo logins through the SDK and
tries each action. It needs `PROJECT_ID` and the `DEMO_*` logins; without them
it prints `SKIPPED` (a skipped run proves nothing). Every refusal must come
from Norbix ("Caller is missing required permission …"). The manager's writes
go to one throwaway record it adds itself.

| Login | Allowed | Refused by Norbix |
| --- | --- | --- |
| viewer | read | add, change, delete, list users, send SMS, upload, change its own profile |
| manager | read, add, edit | delete one, delete many, list users, invite a user, send SMS, upload, change its own profile |

## Own scope for visitors who sign up (not open yet)

Norbix's "own data" actions (`database:readOwn`, `updateOwn`, `deleteOwn`,
`createAsUser`) give a login its own records on a collection that keeps a
record owner. Tried with two throwaway logins: B could not find, count,
aggregate, read, update, replace or delete A's record (bulk calls changed
nothing). What Norbix cannot express is "read the shared demo data **and** my
own, but not another visitor's":

- a full read needs `database:read`, which reads every row, other visitors'
  included, and policies have no conditions;
- the shared viewer and manager logins read with `database:read` too, so they
  would see every visitor's own records.

The options, for the owner to choose:

1. **Own collections for visitors** (`my_owners`, `my_pets`, `my_visits`, the
   same fields): visitors get only the own actions there plus read on the
   catalog; the shared logins never read them. Clean, no Norbix change; the
   app picks the collection names by role.
2. **An own clinic only**: visitors read and write only their own records on
   the same collections (plus the catalog), and see no shared clinic; the
   shared logins still read their rows (a privacy gap).
3. **A Norbix feature**: a policy that limits `database:read` to rows without
   an owner (or the caller's), so one collection serves both.

Until then `DEMO_ALLOW_SIGN_UP=false`, and public sign-up stays off in Norbix.

## The nightly reset

`npm run reset -- --demo` deletes and writes again only the shared rows of
owners, pets and visits (rows without a record owner, filter
`{"_meta.responsibleUserId":{"$exists":false}}`). The catalog (treatments,
products) is made once and kept, because visits point at it. A visitor's own
records are never touched.

## Checklist for another template

1. Copy `app/lib/demo.ts`, `instrumentation.ts`, the three routes and
   `demoWaysIn.tsx`; change the meta tag name and the texts.
2. Write `setup/norbix/roles/demo-viewer.json` and `demo-manager.json` for your
   collections; no delete, no users, no sending.
3. Make the demo logins with `--skip-default-role` (`seed.mjs --demo-users`).
4. Replace any in-browser user listing with a server route.
5. Make the reset delete shared rows only.
6. Run `npm run test:demo-access` and keep its output.
