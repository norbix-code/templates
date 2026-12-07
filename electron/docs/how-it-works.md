# How Electron works

Electron is a small Node server and a React app. Norbix is the whole backend:
the server holds one API key (service user "Electron web shop") and does every
read and write through the official SDK (`@norbix.ai/ts`). The browser talks
only to the server (`/api/…`), never to Norbix, so prices, discounts and stock
are always checked on the server.

## Which Norbix module does what

| Need | Norbix module | In this repo |
| --- | --- | --- |
| Customer accounts, sign-in, password reset | Membership (native sessions in an HttpOnly cookie) | `server/accounts.ts` |
| Catalogue, stock, orders, saved carts, subscriptions | Database: 10 collections, 1 taxonomy | `setup/norbix/schemas`, `server/catalog.ts`, `server/orders.ts` |
| Who may do what | Roles and policies: Shop server, Shop automations, Shop staff | `setup/norbix/roles` |
| Mark an order paid, stop its reminders, email the customer | Workflow "Order paid" | `setup/norbix/workflows/order-paid.yaml` |
| Real payments (test mode) | Payments: payment order + Montonio / Neopay hosted checkout; trigger `payments.order.paid` → workflow "Payment received" | `server/payments.ts`, `payment-received.yaml` |
| Cart reminders at 24 h / 48 h, stock back at 72 h | Scheduler "Cart reminders" (every 15 min) → workflows "Cart reminder", "Release order", "Release stock line" | `cart-reminders.yaml`, … |
| Low-stock email | Trigger on a new `stock_alerts` record → workflow "Low stock alert" | `low-stock-alert.yaml`, `server/stock.ts` |
| Monthly kit box | Scheduler "Monthly kit box" (daily) → workflow "Box order" | `monthly-box.yaml`, `box-order.yaml`, `server/subscriptions.ts` |
| Emails | Email module, 5 MJML templates with the brand colours; sandbox "Test Me" by default | `setup/norbix/templates` |
| The makers' print files and code (optional) | Files, your S3 bucket connected keyless | `setup/apply.mjs` (files and designs steps) |
| Logs and audit | Logs module (workflow runs, emails) | Cloud |

## The data

```
products ──< variants ──1 stock            (stock: available, threshold, revision)
   └─ category (taxonomy "Product categories")
bundles: items = [{sku, quantity}]          promotions: coupon | multi-buy | gift
monthly_box: price, themes [{month, title, summary, parts "SKU*qty,…"}]
orders: items (priced at checkout), stock_lines [{sku, quantity}], status,
        stock_state (held | sold | released | none), hold_until, delivery…
cart_recoveries ──1 orders                  subscriptions ──< orders (source monthly-box)
stock_alerts (one per SKU per day)
posts: title, summary, body (Markdown; all three translatable), pillar
       (solder | print | build), themes, level, minutes, products [SKU…], bundle
creators ──< builds (by slug): story (dated log), lessons, printed, not_sold
       (translatable), parts [{sku, quantity, alternatives [SKU…]}], filaments
```

Times are Unix milliseconds (UTC). Money in Norbix is `{ value, currency: "EUR" }`;
the code counts in cents.

## The flow of an order

1. **Checkout** (`POST /api/checkout`): the server reads the catalogue fresh,
   prices the cart again (`src/domain/pricing.ts`: bundles, multi-buy, coupon,
   gift, shipping), takes the parts off the shelf and saves the order
   (`awaiting-payment`, `stock_state: held`, `hold_until` = now + 72 h).
   - Taking stock is **all or nothing**: each `stock` row is written only if
     its `revision` is still the one read (Norbix refuses otherwise, the server
     reads again). If one SKU is short, the units already taken go back.
   - A SKU at or below its threshold gets a `stock_alerts` row → "Low stock alert".
   - With "remind me" ticked: a `cart_recoveries` row with a private link.
2. **Pay**: simulated → the server starts "Order paid". Real → the server makes
   a Norbix payment order (`ord_…`, the shop order id in its metadata) and sends
   the customer to Montonio / Neopay; when it is paid Norbix starts
   "Payment received" → "Order paid".
3. **Order paid**: marks the order `paid` only if it is still awaiting payment
   (a second payment event changes nothing), ends its cart reminders, emails
   "Order paid" (money as "9,89 €" in Lithuanian, "€9.89" in English). A
   payment that arrives after the hold ran out (order already cancelled, stock
   back on the shelf) is not dropped: the order gets `late_payment_at` and the
   payment's ids, a warning is logged, and `/staff` shows "paid after its hold
   ran out: refund or re-hold". Stock is not touched.
4. **Not paid**: every 15 minutes "Cart reminders" sends the due reminders
   (each marked sent before it is sent, so never twice) and, for orders whose
   hold ran out, "Release order" cancels them and puts each line back
   ("Release stock line", again written only if the row did not change).
   Every reminder has a "Stop these reminders" link (`/recover?stop=1#…`:
   one click on that page stops them). From the moment the hold runs out the
   receipt and the account show the order as **expired** with "Order again"
   (the same items into the cart), and paying it answers 410 "expired, please
   order again" (`src/domain/orders.ts`, one read-only rule for every page).
5. **Ship**: on `/staff` a person books the shipment (simulated tracking
   number) → `shipped`.

## The monthly kit box

`subscriptions` has a `next_box_at` per subscriber. "Monthly kit box" runs
daily and starts "Box order" for each one that is due: it makes an order for
that month's theme (`source: monthly-box`, the parts as `stock_lines`,
`stock_state: none`), moves `next_box_at` on 30 days and emails "Monthly box
ready". The parts are taken off the shelf when the customer pays. Norbix
Payments has no saved-card charging, so each month is paid by the customer.

## The code

```
server/        the Node server: api.ts (routes), orders.ts, stock.ts, payments.ts,
               accounts.ts, recovery.ts, subscriptions.ts, staff.ts, catalog.ts
src/domain/    shared by browser and server: types, pricing, delivery, format
src/pages/     the pages; src/components/ the shared parts
setup/         the Norbix project as files and the scripts that apply them
scripts/       draw the product pictures, refresh the parcel lockers, screenshots
```

## The blog and the three paths

Every category belongs to one of three paths (`src/domain/pillars.ts`): learn
to solder, 3D print your parts, build projects. The mega menu, the home page
and the blog are grouped by them. A blog post (collection `posts`) names its
path, its themes (garden, garage, at home…) and its parts list as SKUs; the
post page shows that list with live prices and stock, an "Add all to cart"
button and the post's bundle. The body is a small Markdown that
`src/components/Markdown.tsx` turns into React elements (no HTML from the
database reaches the page); links stay inside the shop. The list of posts comes
with the catalogue (`/api/catalog`, without bodies); one post with its body is
`/api/posts/:slug`. Edit or add posts in Cloud → Database → posts, or in
`setup/seed/posts.json` for a fresh seed; `tests/blog.test.ts` checks that every
SKU, bundle and link in the posts exists.

## Makers and their builds

`/makers` lists the creators (collection `creators`: a profile, not a sign-in)
and their builds (collection `builds`). A build has a dated build log
(`story`: Markdown where every `## 2026-05-02 · Title` heading becomes an entry
on a timeline), `lessons`, `printed` (the printed parts with filament, grams
and hours), `not_sold` (what else you need that the shop does not sell) and
`parts`: SKUs with a quantity and the SKUs that also work. On the build page
"Make your own: the parts" adds every line to the cart; when a part is sold
out, the first alternative in stock takes its place. The filament the build
used is added as one spool each. Seed data: `setup/seed/makers.json`;
`tests/makers.test.ts` checks every SKU, alternative, link and log date.

**Files to make your own.** A build's print files, code, pin table and licence
live in `setup/seed/designs/<build>/` (STLs from `npm run designs`, the rest
written by hand). Setup uploads them to Files under `designs/<build>/`; the
seed writes their names, kinds and sizes into the build's `files`. The browser
downloads them from `GET /api/builds/:slug/files/:name`: the shop server reads
the file with its own key (role "Shop server", `files:read`) only when the
build's record lists that name, and sends it as an attachment. The storage
path is never taken from the address. Without `FILES_INTEGRATION_ID` the build
has no files and the page shows none. `tests/designs.test.ts` checks that every
STL is a closed mesh of the stated size.

## Two languages

The shop opens in English; Lithuanian is the second language
(`DEFAULT_LANG` in `src/i18n.ts`). In Norbix the project's default language
is Lithuanian (`setup/norbix/project.json`, applied as the project's
languages); the server always asks for the shopper's language by name.

- **Catalogue**: product names, summaries, descriptions, specs, variant names,
  bundles and promotions are Norbix *translatable fields*: one field holds
  `{"lt": "…", "en": "…"}`. The server asks Norbix in the shopper's language
  (the SDK client's `language`) and gets the right text back; it keeps one
  catalogue cache per language. Category names are taxonomy terms with a name
  per language. The monthly box's projects keep `{lt, en}` inside their list.
- **Pages**: English in the code (`t('…')`), Lithuanian in `src/i18n.lt.ts`.
  The server's own messages (errors, stock warnings) are translated in
  `server/messages.ts` from the `X-Shop-Language` header.
- **Where the choice is kept**: in the browser (localStorage), so it stays for
  the whole visit and the next one; and, for a signed-in customer, on their
  Norbix login (`userGeneralInfo.language`, `POST /api/account/language`).
  Signing in on another device switches the shop to the account's language.
- **Emails**: each order and subscription keeps its language; every email
  template has a Lithuanian and an English translation, and the workflow sends
  the one that matches.
