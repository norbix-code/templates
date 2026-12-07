# Demo mode

The shop runs as a public live demo at `https://electron.norbix.io` with
`DEMO_MODE=true`. A shop you clone leaves that setting out and behaves as
before. Nothing on this page holds an id, a key or a password.

The pattern comes from the Pawbook template. Electron differs in one way that
changes how it is done: **the browser never talks to Norbix**. Every call goes
through the shop's own server, which holds the only API key. So the demo's
limits are kept in two places: the server refuses what a demo login may not do,
and the demo logins' Norbix roles allow nothing but reading their own profile.

## What the visitor sees

| Where | What |
| ----- | ---- |
| The shop | open to everyone, no sign-in: browse, cart, guest checkout |
| Checkout | example details are shown and stored; "Demo: no money moves"; the order is paid at once ([demo-checkout.md](demo-checkout.md)) |
| Sign-in page | a banner ("Live demo. Shared data goes back to its starting state every night.") and two buttons: **Look around**, **Try as manager** |
| Warehouse page (`/staff`) | a line says which demo login is in use; the viewer sees no working restock or shipment buttons |
| Create an account | switched off unless `DEMO_ALLOW_SIGN_UP=true` |

There are no social sign-in buttons in this shop.

## The rules, and where each one is

All of them are small functions in `server/demo.ts`, tested in
`tests/demo.test.ts`.

| Rule | Where |
| ---- | ----- |
| A demo button signs in on the server with the login from the environment. The browser gets a session cookie, never the email or password. | `demoSignIn()` in `server/accounts.ts`, route `POST /api/auth/demo` |
| The viewer may look; the manager and real staff may restock and book a shipment. | `staffLevel()`, `requireStaff(…, 'manage')` in `server/staff.ts` |
| A demo login is many visitors at once, so it has no customer account: it orders as a guest, and the account pages answer 403. | `isDemoLogin()`, `requireCustomer()` |
| The demo login's email is not sent to the browser (Norbix locks a login after 5 wrong passwords). | route `GET /api/auth/me` |
| The demo stores example details instead of what the visitor typed, and sends no cart reminders. | `withoutPersonalDetails()`, route `POST /api/checkout` |
| No sign-up unless allowed. | `waysIn()`, `register()` |
| No payment provider; never start with live keys. | `paymentsMode()`, `startupProblem()` in `server/config.ts` |
| Search engines stay out. | `public/robots.txt` (always), header `X-Robots-Tag: noindex, nofollow` in demo mode (`securityHeaders()`) |
| `GET /api/health` answers `{"ok":true}` without calling Norbix. | `server/api.ts` |
| The rate limit counts per visitor behind the hosting's proxy. | `TRUST_PROXY=true`, `clientAddress()` in `server/api.ts` |

## The Norbix side

| File | What |
| ---- | ---- |
| `setup/norbix/roles/demo-viewer.json`, `demo-manager.json` | the two demo roles. Both may only read their own profile in Norbix: the shop's data is read and written by the server. So a visitor who takes the session out of the cookie and calls Norbix directly gets nothing. |
| `setup/norbix/roles/demo-reset.json` | the nightly reset's own service user and role: delete orders, saved carts and stock alerts; update stock. Nothing else. |
| `npm run setup -- --only demo` | makes the three roles, the "Demo reset" service user and its key. Never part of a plain `npm run setup`. |
| `npm run seed -- --demo-users` | makes the two shared logins with random `example.com` emails and **no default role** (`--skip-default-role`: the "Authenticated" role would let a login change its own profile). |
| `demo-deploy.env.local` | git-ignored. The hosted demo's values: the server key, the role ids, the demo logins, the reset key. The scripts write to it and print none of it. |

## The nightly reset

`npm run reset -- --demo` (`setup/reset-demo.mjs`) runs in a container with no
CLI sign-in and no local files, so it uses the SDK and reads only
`PROJECT_ID`, `DEMO_RESET_API_KEY` (the "Demo reset" key; `NORBIX_API_KEY` is
read when that is not set) and `DEMO_STOCK`.

- It deletes guest orders with their saved carts, and every stock alert.
- It puts every SKU back to `DEMO_STOCK` units (500), so one visitor cannot
  empty a shelf for the next.
- It leaves the catalogue, the logins, and the orders and monthly-box
  subscriptions of people with their own account.
- It ends with a non-zero exit code when something fails.

`--dry-run` only counts.

## Environment

| Name | Default | Meaning |
| ---- | ------- | ------- |
| `DEMO_MODE` | off | `true` only on the hosted demo |
| `DEMO_VIEWER_EMAIL`, `DEMO_VIEWER_PASSWORD` | – | the shared viewer login (server only) |
| `DEMO_MANAGER_EMAIL`, `DEMO_MANAGER_PASSWORD` | – | the shared manager login (server only) |
| `DEMO_VIEWER_ROLE_ID`, `DEMO_MANAGER_ROLE_ID` | – | written by `npm run setup -- --only demo` |
| `DEMO_ALLOW_SIGN_UP` | `false` | lets visitors create an account |
| `DEMO_RESET_API_KEY` | – | the "Demo reset" key, for the nightly job only |
| `DEMO_STOCK` | `500` | units of every SKU after a reset |
| `TRUST_PROXY` | off | `true` behind the hosting's proxy |

## Own scope for visitors who sign up (not open)

Orders, monthly-box subscriptions and saved carts already belong to one
account (`buyer`), and the server only ever reads a customer's own. What is
missing is the same promise from Norbix itself, and a decision about stock,
which every visitor shares. Until the owner chooses, sign-up stays off and
guest checkout covers the buying flow.

## Not limited by a Norbix policy

- The Warehouse limits (viewer, manager) are kept by the shop server, because
  the server does the reading and writing with its own key. The test proves the
  server refuses; it is not a Norbix refusal.
- A login can change its own password whatever its role (found on Pawbook).
  The demo logins' emails are random and stay on the server, which is what
  protects them.
