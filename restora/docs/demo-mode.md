# Demo mode: the live demo at restora.norbix.io

Restora also runs as a public live demo. This page says what is different
there and how it is built, following the pattern Pawbook proved
(`pawbook/docs/demo-mode.md`). Nothing here holds an id, a key or a password.

A cloned Restora behaves as before: demo mode is off unless the server has
`DEMO_MODE=true`.

## What the visitor sees

The sign-in page shows a banner ("Live demo. Shared data goes back to its
starting state every night.") and the ways in:

| Button | What happens | Norbix role |
| --- | --- | --- |
| Look around | the server signs in as the shared viewer login | `demo-viewer` |
| Try as manager | the server signs in as the shared manager login | `demo-manager` |
| Create your own account | off (`DEMO_ALLOW_SIGN_UP=false`); see "Own scope" | – |

Both demo logins see Ray's board. Inside the app a strip says which demo login
is in use and that data resets nightly.

| | Look around | Try as manager |
| --- | --- | --- |
| See the board, cards, offers, drawn pictures | yes | yes |
| Move a card, give it to a mechanic or the AI | no | yes |
| Run an AI parts search ("Find offers") | no | yes, within the daily cap |
| Choose an offer | no | yes (nothing is bought) |
| Delete anything | no | no |
| Upload a photo | no | no |
| See or manage users | no | no (mechanic names come from `/api/people`) |
| Ask an AI tool to write into the project | no | no: that needs a person's own CLI or MCP sign-in, which demo logins do not have |

Social sign-in buttons show as an example, but in demo mode pressing one only
says "Switched off in this demo." No search engine lists the demo:
`public/robots.txt` disallows everything, and in demo mode every page carries
`<meta name="robots" content="noindex, nofollow">`.

The buttons a role may not use are hidden, but that is a courtesy only:
**Norbix refuses the action itself**, and `npm run test:demo-access` proves it.

## The AI parts search in the demo

- A search is real: Exa searches the live web (keyless, rate limited), and the
  AI model (the project's LLM integration) compares the pages it found. Offers
  on a card come from that run, never from the demo data: `npm run reset --
  --demo` writes no offers.
- **Cost of one run**: one web search (free, keyless Exa) and one model call
  to the project's default LLM integration, billed by its provider per token.
  Measured on the two real runs: 4,016 in / 611 out tokens (62 s, 2026-12-02)
  and 6,462 in / 846 out tokens (23 s, 2026-12-07, as the demo manager), so
  about 5,000 to 7,500 tokens a search; a capped search (over the daily limit)
  ends in under a second with no model call.
- **The cap**: at most `DEMO_AI_STEPS_PER_DAY` searches (default 10) in 24
  hours, for all visitors together: every visitor uses the same shared login,
  so a per-visitor count would mean nothing. The cap lives in the workflow
  "Find part offers" (steps `clock`, `countToday`, `underCap`), so Norbix
  enforces it, not the browser: a search over the cap marks the card "The AI
  searches for today are used up". `npm run setup` writes the number into the
  workflow.

## Files

| File | What it does |
| --- | --- |
| `app/lib/demo.ts` | reads every `DEMO_*` setting and the demo logins; refuses a live payment key in demo mode |
| `app/lib/demo.test.ts` | unit tests of the settings |
| `instrumentation.ts`, `instrumentation-node.ts` | at server start: a live payment key stops a demo server |
| `app/api/demo-login/route.ts` | `POST {who: 'viewer'\|'manager'}`: signs in on the server with the env login, answers with the session token only |
| `app/api/health/route.ts` | `GET` → `200 {"ok":true}`, never calls Norbix |
| `app/api/people/route.ts` | the mechanics' names for a signed-in caller, read with the server key (role "Restora app server"), so no browser login lists users |
| `app/api/board-config/route.ts` | gives the pages the role ids and the demo's settings (no secrets) |
| `app/layout.tsx` | in demo mode: `<meta name="restora-demo" content="on">` and the robots meta |
| `public/robots.txt` | `User-agent: *` / `Disallow: /` |
| `src/features/auth/demoWaysIn.tsx` | the banner and the ways in |
| `src/features/auth/login.tsx` | social buttons switched off in demo mode |
| `src/components/layouts.tsx` | the in-app demo strip |
| `src/features/board/hooks/useWho.ts` | maps the roles to what each page offers (`can.edit`, `can.upload`) |
| `setup/norbix/roles/demo-viewer.json`, `demo-manager.json` | the two roles and their policies, with a plain-words note each |
| `setup/norbix/roles/demo-reset.json` | the nightly reset's service user "Demo reset" and its role |
| `setup/norbix/roles/app-server.json` | the server key's extra right: read users, for `/api/people` |
| `setup/norbix/workflows/find-part-offers.yaml` | the daily AI cap (first four steps) |
| `setup/seed.mjs --demo-users` | makes the two demo logins (random emails, no default role), writes their logins to `demo-deploy.env.local` |
| `setup/reset.mjs --demo` | the nightly reset through the SDK (`setup/store.mjs`) |
| `setup/plan/pictures/` | the drawn pictures on five done cards (SVG sources and PNG) |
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
| `DEMO_AI_STEPS_PER_DAY` | `10` | AI part searches per 24 hours, all visitors together (enforced by the workflow) |
| `DEMO_MAX_FILES_PER_USER`, `DEMO_MAX_FILE_MB` | `20`, `5` | kept for the shared pattern; the demo logins cannot upload at all |
| `EXTRA_ORIGINS` | – | more addresses (comma list): Norbix allowed origins (`npm run setup`) and the photo bucket's CORS |
| `DEMO_RESET_API_KEY` | – | the "Demo reset" service user's key, for the nightly reset |
| `NORBIX_API_KEY` | – | the same role for any project service key; `DEMO_RESET_API_KEY` wins |
| `PORT` | `3000` in the image | the server's port |

## The roles

- **demo-viewer**: `database:read` on cars, part groups, cards and offers;
  `files:read`; `membership:readOwn`. Nothing else.
- **demo-manager**: `database:read`, `create`, `update` on the same four
  collections (no `delete`); `files:read`; `membership:readOwn`. Giving a card
  to a mechanic (`changeResponsibility`) is allowed with `database:update`.
  No upload, no users, no settings, nothing sent.

Both logins are made with `--skip-default-role` (no "Authenticated", whose
own-data policies would let a visitor upload, write their own records and
change the shared login's profile) and with random emails (Norbix locks a
login after 5 wrong passwords; a public email would let anyone lock it).

## The proof

`npm run test:demo-access` signs in as both demo logins through the SDK and
tries each action. It needs `PROJECT_ID` and the `DEMO_*` logins; without them
it prints `SKIPPED`. Every refusal comes from Norbix ("Caller is missing
required permission …"). The manager's writes go to one throwaway card it adds
itself (the nightly reset removes it). It starts no AI search.

Result on 2026-12-07 against the Restora project: all 20 checks passed, one
known Norbix gap reported.

| Login | Allowed | Refused by Norbix |
| --- | --- | --- |
| viewer | read the four collections; stays signed in when another visitor signs out | add, change, start a search, delete, list users, upload, change its own profile |
| manager | add a card, edit it, give it to a mechanic | delete one, delete many, delete offers, list users, invite a user, change its own profile, upload |

## The nightly reset

The server runs, every night, from a checkout with `npm ci` (the app image has
no `setup/`):

```bash
PROJECT_ID=… DEMO_RESET_API_KEY=… npm run reset -- --demo
```

It deletes every row of cars, part groups, cards and offers and writes Ray's
plan again through the SDK, as the service user "Demo reset", whose role may
only do that, read users (to hand each card to its mechanic) and read the
drawn pictures. No CLI sign-in, no `.env.local`, no `aws`. All rows are shared
demo data, because visitors cannot sign up; once they can, the reset must keep
their own rows (see below). Checked 2026-12-07 from a copy without `.env.local`:
about 10 seconds.

The five drawn pictures are stored once in Files (`demo-pictures/`) by a
normal `npm run seed` or `npm run reset`; the demo reset finds them by path.

## Open gaps (Norbix)

- **A login can change its own password, whatever its role.** Same as in
  Pawbook: the demo viewer, with no `membership:update`, changed its password
  (to the same password). A visitor who sets a different one takes the shared
  login over until someone makes a new one. `npm run test:demo-access` reports
  it as `GAP (Norbix)`.

## Own scope for visitors who sign up (not built)

What it would mean for Restora's data:

1. A visitor would need their own car, columns and cards: one board is one
   car, and cards point at a car and a part group, so "my own card on the
   shared board" mixes owners on one board.
2. Norbix cannot express "read the shared board and my own, but not another
   visitor's": `database:read` reads every row and policies have no
   conditions. The cleanest is own collections for visitors (`my_cars`,
   `my_part_groups`, `my_cards`, `my_offers`) with the own-data actions, and
   the workflow made to start on `my_cards` too (one more trigger, the same
   daily cap counting both).
3. The record owner is already used on `cards` to mean "the mechanic who does
   it"; a visitor's own cards would need the visitor as owner, so a visitor
   could not hand a card to a demo mechanic and keep seeing it.

Until the owner chooses, `DEMO_ALLOW_SIGN_UP=false` and public sign-up stays
off in Norbix.
