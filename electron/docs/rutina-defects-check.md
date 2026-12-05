# Electron vs. the Rutina end-to-end defects (5 December 2026)

An end-to-end test of another Norbix shop (Rutina Plaukams) found the defects
below. Each was checked on Electron (project `pr_6fnD8Q6cU4cNn3vYs4eBDV`,
PROD), fixed where it applies, and proved on the live project. The fixes are
in the setup files, so `npm run setup` keeps them; `tests/rutina-defects.test.ts`
guards them.

## Findings

| #   | Item (Rutina) | Applies to Electron? | Evidence | Fix | Proof |
| --- | ------------- | -------------------- | -------- | --- | ----- |
| A1  | Order-lines filter used `{"$oid": id}` on a string field | **No** | `$oid` is only used on `_id` (`order-paid.yaml` step `order`, `release-order.yaml`, `cart-reminder.yaml`, `box-order.yaml`). `cart_recoveries.order` is stored as a string (live record `6b13ef72…5e10`: `"order": "6b13ef72…5e0f"`) and filtered as a string (`stopReminders`). | none; a test now fails if `$oid` appears on any key but `_id` | live run `wfr_2MwqX72d4fpWSOhuUWPVJC` (before) and `wfr_4usdxMTZcW1cTtW33z6TUy` (after): recovery went `active → paid` |
| A2  | A number bound through a whole-value binding arrives as a string; `database.update` rejects it | **No** | every `database.update` / `insert` with a number takes a transform-built object (`Steps.who.Output.paid`, `Steps.next.Output.fields`, `Steps.plan.Output.order`); `release-line.yaml` takes `quantity` as `[integer, string]` and parses it | none; test: an update / document is either a literal with no `@Model` values or one `@Model.Steps.X.Output` object | live order `EL-692F4CAD`: `paid_at` = `1796470334000` (integer) |
| A3  | Email helper argument without `@Model.`: token not collected (CM-ERRORS-EMAILS-021) | **No** | the only bare `Model.` use is the `@foreach` over `items`, and every template prints `@Model.Steps.who.Output.items` once (hidden) so it is collected; `norbix email template tokens` lists `Steps.who.Output.items` for all 5 templates, en and lt | none; test: every bare `Model.X` in a template is also printed as `@Model.X`, and the reminder transform makes every value its templates print | campaigns below rendered the item lines |
| A4  | `email.send` answers `{accepted:true, campaignId:null}`; placeholder written to a `^cmp_` field | **No** | no workflow reads or stores `campaignId` (the step's success is all that is used); live runs answer `{"accepted": true, "campaignId": null}` | none; test: no workflow mentions `campaignId` / `cmp_` | the campaign is found by template, recipient and time: `cmp_6VdCon8t3c4hUJxezVAHBu` |
| B   | Search dialog texts all the same captured word; English suggestions must search English words | **No** | no Liquid header: the search is the React dialog in `src/components/Layout.tsx` (`Search`), one translated placeholder, no captured suggestions; it filters the catalogue of the current language | none | `/api/catalog` en: `sensor` 7 hits, `jutiklis` 0; lt: `sensor` 0, `jutiklis` 7; `pico`, `servo`, `EL-PI5-8GB` hit in both |
| C1  | Order page / payment answer a retry error for an expired order | **Yes** | between `hold_until` and the 15-minute sweep the receipt showed "Awaiting payment" with no card at all; after release "Cancelled" with no way back; `POST …/pay` answered 409 | `src/domain/orders.ts` `isExpired()` (one read-only rule) → `OrderView.expired`; receipt shows "This order has expired … " with **Order again** (same items into the cart); pay answers **410** "This order has expired … Please order again." (lt translated) | order `EL-CE0F628D`, same record: old server (3215) `expired: None`, 409; new (3216) `expired: true`, 410 |
| C2  | Account list and detail show "expired" through one read-only lookup that fails safe | **Yes** | the list and detail badges used the stored status | both use `shownStatus()` from the same `toView()` (no extra call). Fails safe: no hold time, paid, shipped or a monthly box (`stock_state: none`) is never expired | `/api/account/orders` (Olivia): `EL-CE0F628D awaiting-payment True`; phone screenshot: badge "Nebegalioja", button "Užsisakyti iš naujo" |
| C3  | Test by backdating one test order's own records | done | `db update orders --id 6b13f66cab6c26f0daaef587 {hold_until}` and `cart_recoveries --id 6b13f66cab6c26f0daaef588 {expires_at}`, each `--dry-run` first; then "Release order" started for that `orderId` only (not the sweep) | — | run `wfr_1jqBg62sLhDwLBR3xFYSQ1`: cancelled, stock `58 → 59`, recovery `expired` |
| D   | Privacy policy mentions Shopify | **No** | Electron has no privacy-policy page (no route in `src/App.tsx`). "Shopify" appears only in the README's story. Note: the account form says "I accept the terms and the privacy notice" with no notice to link to | none (legal text is the owner's) | `grep -rni shopify src server` empty |
| E1  | Test orders stored as live and taking real stock | **Partly** | the whole project is a demo shop with demo stock, and a simulated payment is stored as `payment_provider: Simulated` (receipt, banner and email say no money moved). But a sandbox-key payment through "Payment received" would have been stored and emailed as plain "Norbix Payments" once "(test mode)" was taken out (E2) | "Payment received" writes `${paymentLabel}`, filled by `setup/apply.mjs` from `PAYMENT_TEST_MODE` (the server's switch): "Norbix Payments (test mode)" until it is `false` | live `Payment received`: `provider: "Norbix Payments (test mode)"`; order `EL-692F4CAD`: `payment_provider: Simulated` |
| E2  | Checkout copy says "test payment" | **Partly** | simulated copy is shown only when `payments: simulated` (correct). But "(test mode)" was hard-coded in `paymentLabel()` and in `payment-received.yaml`, so it would stay on pages, orders and emails with live keys | `PAYMENT_TEST_MODE` (default `true`, `.env.example`) drives both the server's label and the workflow's `${paymentLabel}` | tests `says "test mode" only while…`; live workflow republished (see E1) |
| E3  | Cart-recovery code length; where the stop-reminders link lives | **Partly** | code `COMEBACK-` + 12 hex (48 bits), bound to the cart and only after the 2nd email: fine. The stop button was only on the page behind "Back to my cart"; the emails had no stop link | every reminder email (en, lt, both kinds) has "Stop these reminders" → `/recover?stop=1#…`; that page puts the stop button first (one click; a mail scanner opening the link stops nothing) | order `EL-B75442A0`: reminder run `wfr_3gJRXE0UahnjDgVOm0p9Jd`, campaign `cmp_37jbdflVeQlurYHT5KjmAM` Completed with `recover?stop=1#` in it; click → recovery `stopped` |
| E4  | "Nuolaida: −0.00" and "3.00 EUR" in emails instead of "3,00 €" | **Yes (money format)** | no discount line is printed when it is 0, but the Lithuanian emails printed `€66.90` and `free` (run `wfr_2MwqX72…`). Also the checkout's delivery prices were hard-coded `€2.99` / `€4.99` | `order-paid`, `cart-reminder`, `box-order` format by language: `6,90 €` / `nemokamai` (lt), `€6.90` / `free` (en); checkout uses `money(SHIPPING[…])` | run `wfr_4usdxMTZcW1cTtW33z6TUy`: `"1\|Raspberry Pi Pico 2 (…)\|6,90 €"`, `"total": "9,89 €"`; checkout shows `2,99 €`, `4,99 €` |
| E5  | "Found 1 results" pluralisation | **Yes** | `'{n} products'` (lt `{n} prekės` → "1 prekės"), "Show N products", cart "Krepšelis, prekių: N", bundle "{n} parts" ("1 dalys"), "N box" + `'es'` glued onto Lithuanian, "N item" + `'s'` on the recover page | `countOf()` / `tn()` in `src/i18n.ts` (en one/other, lt one/few/many) and `NOUNS` | `/shop?q=alvik` → "1 prekė"; cart button "Krepšelis, 1 prekė"; recover page "1 prekė"; test with 1, 2, 10–21, 101, 111 |
| E6  | No HSTS header | **Yes** | `server/index.ts` set only nosniff, referrer, frame headers | `securityHeaders()` in `server/http.ts`: `Strict-Transport-Security: max-age=31536000; includeSubDomains` in production with an `https://` `APP_URL` | built server: `APP_URL=https://shop.example.com` → header present; `http://localhost` → absent |
| E7  | Docs disagree with `/api/health` paymentMode | **No (no such route)** | there is no `/api/health` (404); the mode is `GET /api/config` → `payments: simulated`, which README, `.env.example` and `docs/` all say is the default | README now names `/api/config` and `PAYMENT_TEST_MODE` | `curl /api/config` → `{"payments":"simulated",…}` |
| F1  | Phone layout | checked | 375 × 812: product, checkout, receipt, expired order, recover page usable | (the `€4.99` above was found here) | screenshots in the session |
| F2  | Guest checkout | checked | `EL-692F4CAD` placed as a guest, Omniva locker, paid (simulated) | — | trace below |
| F3  | Register / sign-in / reset | checked (no new users) | sign-in of both demo logins 200; wrong password 401; reset answers 200 for a known and a malformed address (does not reveal accounts); register not run, to create no user | — | API answers |
| F4  | Forms | checked | cross-site POST → 403; checkout blocks submit until a locker is chosen ("Pirmiausia pasirinkite paštomatą."). **Note:** "remind me" is pre-ticked (`Checkout.tsx` `useState(true)`) | left as is (product decision) | — |
| F5  | Gift cards | **No** | there are none (only a free-gift promotion) | — | `grep -i "gift card"` empty |
| —   | Monthly box order past its 14-day window (found while fixing C) | **Yes** (behaviour change) | `toView` set `canPay` false once `hold_until` passed, so a box order (`stock_state: none`, parts are held only when paid) lost its Pay button though `payOwnOrder` would still take it | `canPay` stays true for `stock_state: none`; such an order is never "expired" | unit test (`isExpired(…, 'none')`); not run live (no subscriber record of this check) |
| F6  | A late payment after the hold was released | **Yes** | "Order paid" on a cancelled order only logged "nothing changed": with real payments, money taken and no trace | `order-paid.yaml`: `late` → `markLate` (filter `status: cancelled`) writes `late_payment_at`, `payment_provider`, `payment_order_id`; `lateLog` warns; stock untouched. New field `orders.late_payment_at`. `/staff` shows "Paid after its hold ran out: refund or re-hold" | run `wfr_5caL6yERl4Y1GdmmzQeL6f` on `EL-CE0F628D`: `late_payment_at` set, still `cancelled`, stock stayed 59; `/api/staff/warehouse` → `paidLate: true` |

## Live definitions vs. the files

Baseline before any change: `npm run setup -- --dry-run` → "Nothing to
change". Applied with `--only collections,templates,workflows` (7 changes:
`orders` schema, templates "Cart reminder" and "Cart reminder with a code",
workflows Order paid, Payment received, Cart reminder, Box order), then
`--only workflows` once more for `${paymentLabel}`. After the tests, the full
`npm run setup -- --dry-run` → "Nothing to change" (live = files).

Run live after the change: Order paid v5 (paid and late branches), Release
order, Cart reminder (first, en). `norbix email template tokens` lists
`Steps.who.Output.stop_link` for en and lt of both reminder templates. Box
order v5 was run with a subscription id that matches nothing (`wfr_6i8jdsA0K7lWNIsXSuxqb8`:
compiles, writes nothing); its new money format was **not** run on a real
subscription. The Lithuanian reminder and the second reminder were not sent.

## The test order, end to end (`EL-692F4CAD`, guest, phone)

| Step | Result |
| ---- | ------ |
| Snapshot | orders 4 (2 paid, 2 shipped), cart_recoveries 4, stock 94 rows / 2123 units, `EL-PICO2` 60 |
| Order placed | `6b13f630fb7147f343d15f44`, `awaiting-payment`, `stock_state: held`; `EL-PICO2` 60 → 59; recovery `6b13f630…5f45` active |
| Payment | simulated (Pay button) → run `wfr_4usdxMTZcW1cTtW33z6TUy` (v5) succeeded |
| Order paid | `status: paid`, `stock_state: sold`, `paid_at` integer, recovery `paid` |
| Stock | still 59 after payment: taken once, at the hold |
| Email | `emailLt` `{accepted: true, campaignId: null}`; campaign `cmp_6VdCon8t3c4hUJxezVAHBu` "Order paid" lt, **Completed**, sent 1, to `defect-check-1@example.com`, values `6,90 €` / `9,89 €` |
| Snapshot after | only `EL-PICO2` changed (60 → 59); stock_alerts 0 |

## Everything this check created (production project)

- Orders: `EL-692F4CAD` (`6b13f630fb7147f343d15f44`, paid), `EL-CE0F628D`
  (`6b13f66cab6c26f0daaef587`, cancelled, `late_payment_at` set by the test),
  `EL-B75442A0` (`6b13f6dcfb7147f343d15f46`, cancelled).
- Cart recoveries: `6b13f630fb7147f343d15f45` (paid), `6b13f66cab6c26f0daaef588`
  (expired), `6b13f6ddfb7147f343d15f47` (stopped).
- Stock: net `EL-PICO2` −1 (the paid order). The two other orders' units went back.
- Workflow runs: Order paid `wfr_4usdxMTZcW1cTtW33z6TUy`, `wfr_5caL6yERl4Y1GdmmzQeL6f`;
  Release order `wfr_1jqBg62sLhDwLBR3xFYSQ1`, `wfr_9GC8y0ViJPIsxt73ii8kF` (and
  their Release stock line children); Cart reminder `wfr_3gJRXE0UahnjDgVOm0p9Jd`.
- Email campaigns (sandbox): `cmp_6VdCon8t3c4hUJxezVAHBu` (Order paid),
  `cmp_37jbdflVeQlurYHT5KjmAM` (Cart reminder), and a password-reset email to
  `olivia.bennett@example.com`.
- Records written by hand, each by id: `orders/6b13f66c…f587` and
  `orders/6b13f6dc…5f46` `hold_until` backdated; `cart_recoveries/6b13f66c…f588`
  `expires_at` backdated. No aggregate or many-record write.
- `EL-CE0F628D` carries a made-up payment id `ord_defectcheck_late` (the late-payment
  test), so `/staff` flags it "paid after its hold ran out" until `npm run reset`.
- Definitions: a new version of the `orders` schema, 2 templates, 4 workflows
  (Payment received published twice).
- Workflow run `wfr_6i8jdsA0K7lWNIsXSuxqb8` (Box order, no subscription matched).
- No users, keys or integrations were created. The demo logins were signed in
  through the API and signed out again; Olivia's password still works after the
  reset request. `npm run reset` removes the orders and recoveries above.
- Local only: worktree `worktrees/templates/electron-rutina-defects` (branch
  `electron/rutina-defects`) and Docker image `electron-defects-check`.
