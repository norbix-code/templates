# Setting Electron up on Norbix (for AI tools)

You are setting up **Electron**, an electronics web shop (boards, sensors,
robot parts, learning kits, bundles, a monthly kit box), in the user's own
Norbix project. Everything Norbix needs is in `setup/norbix` as files;
`npm run setup` applies them with the `norbix` CLI and is safe to run again.

What gets made in the project:

| What | Where it is defined |
| --- | --- |
| 10 collections: products, variants, bundles, promotions, monthly_box, stock, stock_alerts, subscriptions, orders, cart_recoveries | `norbix/schemas/*.json` (schema, form, list columns) |
| 1 taxonomy "Product categories" with 6 terms | `norbix/taxonomies/categories.json` |
| 3 roles + policies: Shop server, Shop automations, Shop staff; 2 service users ("Electron web shop" with an API key, "Electron automations" for the workflows) | `norbix/roles/*.json` |
| 5 email templates (order paid, cart reminder, cart reminder with a code, low stock, monthly box ready) | `norbix/templates/*.mjml` + `templates.json` |
| 9 workflows (order paid, payment received, release order + line, low stock alert, cart reminder(s), box order, monthly kit box) | `norbix/workflows/*.yaml` |
| 2 Scheduler tasks (cart reminders every 15 min, monthly box daily) | `norbix/scheduler/*.json` |
| Modules on: email (sandbox "Test Me" as default), files, code, scheduler, payments, logs; brand colours; the shop's address | `norbix/project.json` |

## Rules for the AI tool

- Use the user's project only: `PROJECT_ID` in `.env.local`. Never hard-code
  ids; setup finds everything by name and saves ids to `setup/ids.local.json`
  (git-ignored).
- **Never print a key.** `npm run setup` writes the shop server's API key into
  `.env.local` itself. Do not `cat` that file into the conversation.
- **Ask the user before** you: create test users (`npm run seed -- --users`),
  connect a payment provider, connect real email (SendGrid…), or connect a
  storage bucket. Each of these is theirs to decide; payments and real email
  can cost money.
- Payments stay **test mode** until the user says otherwise. Without a provider
  the shop simulates payment and says so on every page.
- Run `npm run setup -- --dry-run` first and show the user what it will change.

## Steps

### 1. Install and sign the CLI in

```bash
npm install
npm install -g @norbix.ai/cli      # if `norbix --version` fails
norbix login --project <pr_…> --no-browser --json
```

Show the user the sign-in link from the answer, wait for them to approve
(`norbix login --wait …` as the answer's `next` says). Use a named profile
(`--profile <name>`) if the user has several Norbix accounts; put it in
`.env.local` as `NORBIX_CLI_PROFILE`.

MCP alternative: the Norbix MCP tools do the same things one by one
(`save_database_schema`, `save_database_taxonomy`, `create_policy`,
`create_role`, `create_email_template`, `save_code_workflow`,
`save_scheduler_task`…); the
setup script is quicker and repeatable.

### 2. Settings

```bash
cp .env.example .env.local
```

Fill in `PROJECT_ID`, `NORBIX_CLI_PROFILE` (if any), `NORBIX_REGION` (the
project's region: `norbix ai context` shows it) and `APP_URL`
(`http://localhost:3215` locally). `STAFF_EMAIL` is who gets low-stock emails.

### 3. Look first

```bash
npm run setup -- --dry-run
```

Read the list of changes to the user. On a project that already has some of
these (same names), setup updates them to match the files.

### 4. Apply

```bash
npm run setup
```

Check after it: `norbix db schemas` lists the 10 collections;
`norbix code workflows list` lists 9 enabled workflows; `norbix scheduler list`
lists 2 tasks; `.env.local` now has `API_KEY` (do not show it),
`STAFF_ROLE_ID`, `ORDER_PAID_WORKFLOW_ID`, `RELEASE_ORDER_WORKFLOW_ID`,
`BOX_ORDER_WORKFLOW_ID`. Running it a second time must say "Nothing to change".

### 5. Storage for the makers' files (optional, ask first)

The shop draws its own neutral product pictures (`npm run images`), so a
storage is optional. It holds the makers' print files and code. Ask which
bucket to use, then:

```bash
npm run setup -- --only files,designs --bucket <bucket> --aws-profile <profile> [--aws-region us-east-1]
```

It deploys a CloudFormation role only this Norbix integration may use (no key
is stored), sets the bucket's CORS to `APP_URL` and makes it the default
storage. Or connect any storage in Norbix Cloud → Files.

With a storage, setup also uploads the makers' print files, code and pin
tables (`setup/seed/designs/<build>/`) to `designs/<build>/` (the `designs`
step; a file of the same size is left alone) and gives the shop server
read access to Files. Without one, the build pages simply show no downloads.
After connecting a storage later, restart the shop server so it reads the new
`FILES_INTEGRATION_ID`.

### 6. The catalogue, and test users (ask before the users)

```bash
npm run seed                 # 59 products, 94 variants with stock, 6 bundles, 3 promotions, the monthly box
```

Only if the user says yes to test logins: copy `demo-logins.example` to
`demo-logins.local`, let the user choose the passwords, then

```bash
npm run seed -- --users      # a customer and a warehouse person (role Shop staff)
```

### 7. Run and check

```bash
npm run dev                  # http://localhost:3215
```

Check: the home page shows bundles and products; add a bundle, check out to a
parcel locker as a guest, press "Pay (simulated)": the receipt says Paid, and
Norbix Cloud → Emails → Campaigns shows "Order paid". With the warehouse login,
`/staff` lists the order to ship.

### 8. Real test payments (optional, ask first)

Norbix's own payment-order checkout works with **Montonio** or **Neopay**.
The user creates a sandbox account with the provider and adds the integration
in Norbix Cloud → Payments, in **sandbox / test mode** (never paste keys into
the chat or a file):

- **Montonio**: the sandbox **Access key** and **Secret key** (`accessKey`,
  `secretKey`, `isSandbox: true`). Card, bank link, Apple Pay, Google Pay.
- **Neopay**: the **Project ID** and **Project key** (`projectId`,
  `projectKey`, `isSandbox: true`). Bank link.

Then:

```bash
npm run setup -- --only payments   # finds the integration, writes PAYMENT_INTEGRATION_ID
```

and in `.env.local`: `PAYMENTS=norbix` (setup writes `PAYMENT_PROVIDER` and
`PAYMENT_INTEGRATION_ID`). The workflow "Payment received" (trigger `payments.order.paid`)
marks orders paid. The provider must be able to redirect back to `APP_URL`.

### 9. Switches only Cloud has

- Email: the sandbox sends nothing out. For real email the user adds SendGrid's
  key in Cloud and makes it the default (`--sendgrid-from` in step 4 prepares it).
- Membership: password-reset emails use Norbix's system template; check it in
  Cloud → Membership → Emails if the user wants their own words.

## Back to a clean demo

```bash
npm run reset            # orders, saved carts, alerts, subscriptions gone; catalogue and stock reloaded
```

## Change something

Edit the files in `setup/norbix` and run `npm run setup` again: a new field
(`schemas/<collection>.json`, then use it in `server/`), a role
(`roles/*.json`), an email (`templates/*.mjml`), a workflow step
(`workflows/*.yaml`; each step has an `about:` line), a schedule
(`scheduler/*.json`). Products, prices and stock are records: change them in
Norbix Cloud (Database → products / variants / stock) or in
`setup/seed/catalog.json` and `npm run reset`.
