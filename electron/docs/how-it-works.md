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
| Product photos (optional) | Files, your S3 bucket connected keyless | `setup/apply.mjs` (files step) |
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
   "Order paid".
4. **Not paid**: every 15 minutes "Cart reminders" sends the due reminders
   (each marked sent before it is sent, so never twice) and, for orders whose
   hold ran out, "Release order" cancels them and puts each line back
   ("Release stock line", again written only if the row did not change).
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
