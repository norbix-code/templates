# The checkout in the live demo

The hosted demo runs with `DEMO_MODE=true`. A shop you clone does not: leave
the setting out and nothing here applies. The rest of demo mode is in
[demo-mode.md](demo-mode.md).

## What the visitor sees

1. They fill in the checkout and press **Place order**. Under the button one
   line says: "Demo: no money moves. Placing the order marks it paid right
   away."
2. They land on the order page, already **Paid**. There is no bank or card
   page in between.
3. The "Order paid" email is made in the sandbox, as for any order.

## How it works

| Step | Where |
| ---- | ----- |
| `DEMO_MODE=true` turns the payments to `simulated`, whatever `PAYMENTS` says. No payment provider is called and no key is needed. | `paymentsMode()` in `server/config.ts` |
| The order is placed as always: prices checked on the server, stock held. | `placeOrder()` in `server/orders.ts` |
| Right after, the server pays it the way the **Pay (simulated)** button does: it starts the workflow "Order paid" with provider `Simulated`. | route `POST /api/checkout` in `server/api.ts`, `simulatePayment()` in `server/payments.ts` |
| The browser learns it is a demo and shows the line. | `demo` in `GET /api/config`, `src/pages/Checkout.tsx` |
| The server refuses to start with `DEMO_MODE=true` and `PAYMENT_TEST_MODE=false` (live keys). | `startupProblem()` in `server/config.ts`, `server/index.ts` |

The same workflow marks the order paid in the demo, with the Pay button of a
cloned template, and after a real payment. So the demo shows the real path
after the money step: stock sold, reminders stopped, email sent.

If the workflow fails, the order stays "Awaiting payment" and its page shows
the Pay button, so the visitor can try again.

The real provider flow (Norbix Payments with Montonio or Neopay) stays in
`server/payments.ts` for your own shop: `PAYMENTS=norbix`, test mode by
default.

## To copy this into another template

1. One setting, read in one place: `demoMode(env)`.
2. Force the payment mode to the imitated one when it is on.
3. After the order (or booking) is saved, call the same "mark paid" step your
   Pay button calls. Do not write a second way to mark something paid.
4. Send `demo: true` to the browser with the other public settings and show
   one line next to the button.
5. Refuse to start in demo mode when the settings say the payment keys are
   live.
6. Test the three pure functions (`tests/demo.test.ts`).
