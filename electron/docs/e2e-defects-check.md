# Defects found in end-to-end testing (5 December 2026)

An end-to-end test of a shop built on Norbix turned up the defects below. Each
one was checked on Electron, fixed where it applies, and tried on a live test
project with a guest order placed from a phone. The fixes are in the setup
files and the code, so `npm run setup` keeps them, and
`tests/e2e-defects.test.ts` fails if one comes back.

## Workflows and emails

| #   | Defect | On Electron | What guards it |
| --- | ------ | ----------- | -------------- |
| A1  | A filter used `{"$oid": id}` on a field that stores the id as a string, so it matched nothing | not present: `$oid` is only used on `_id` | test: `$oid` on any key but `_id` fails |
| A2  | A number bound through a whole-value binding arrives as a string, and `database.update` rejects it | not present: numbers are written through an object a transform step builds | test: an update or insert is a literal, or one `@Model.Steps.X.Output` object |
| A3  | An email helper argument without `@Model.` is not collected as a token | not present: every value a template uses is also printed once as `@Model.…` | test: each bare `Model.X` in a template is printed as `@Model.X` |
| A4  | `email.send` may answer `campaignId: null`; storing it breaks a field that expects `cmp_…` | not present: no workflow reads or stores the campaign id | test: no workflow mentions `campaignId` |

## Orders that ran out of time

| #   | Defect | Fix |
| --- | ------ | --- |
| C1  | Between the end of the hold and the next sweep, the order page showed "Awaiting payment" with no way to pay; after the release it showed "Cancelled" with no way back | `isExpired()` in `src/domain/orders.ts` (one read-only rule). The page says the order has expired and offers **Order again**; paying answers 410 |
| C2  | The account's order list and detail showed the stored status | both use `shownStatus()`. It fails safe: paid, shipped, still on hold, no hold time, or a monthly box is never "expired" |
| F6  | A payment that arrives after the hold was released was only logged | workflow "Order paid" writes `late_payment_at` on the cancelled order; the Warehouse page flags it "paid after its hold ran out" |
| —   | A monthly box order lost its Pay button after 14 days, although it holds no stock | a box order keeps its Pay button and is never "expired" |

## Copy and formatting

| #   | Defect | Fix |
| --- | ------ | --- |
| E1, E2 | "(test mode)" was hard-coded, so it would have stayed on pages, orders and emails with live keys | `PAYMENT_TEST_MODE` (default `true`) drives the server's label and the workflow's `${paymentLabel}` |
| E3  | Cart reminder emails had no stop link | every reminder has "Stop these reminders"; the page behind it stops them with one click (a mail scanner opening the link stops nothing) |
| E4  | Lithuanian emails printed `€66.90` and `free` | money is formatted by language: `6,90 €` / `nemokamai`, `€6.90` / `free` |
| E5  | "1 products" and Lithuanian endings glued onto a number | `countOf()` / `tn()` in `src/i18n.ts` (English one / other, Lithuanian one / few / many) |
| E6  | No HSTS header | `securityHeaders()` in `server/http.ts` sends it in production when `APP_URL` is `https://` |

## Checked, nothing to fix

- Search: one translated placeholder; it searches the catalogue of the current
  language.
- Phone layout at 375 × 812: product, checkout, receipt, expired order and the
  cart-recovery page.
- Guest checkout to a parcel locker, paid with the simulated payment: stock is
  taken once, at the hold, and the "Order paid" email is sent in the order's
  language.
- Sign-in, wrong password (401), password reset (the answer does not reveal
  whether an account exists), cross-site POST (403).
- There are no gift cards and no privacy-policy page. The account form says
  "I accept the terms and the privacy notice": add your own notice and link it
  before you go live.
- "Remind me about my cart" is ticked by default at checkout
  (`src/pages/Checkout.tsx`). Change it if your rules ask for an opt-in.

## Not run

- The monthly box email's new money format was not run on a real subscription.
- The Lithuanian cart reminder and the second reminder were not sent in this
  check.
