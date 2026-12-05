# Triggers

Electron's triggers are written inside the workflows that they start (the
`trigger:` block at the top of the file), so `npm run setup` saves both at once:

| Workflow | Trigger | Starts when |
| --- | --- | --- |
| `workflows/low-stock-alert.yaml` | `source: database`, `event: database.record.inserted`, `schema: stock_alerts` | the shop writes a low-stock alert (a SKU fell to its threshold) |
| `workflows/payment-received.yaml` | `source: payments`, `event: payments.order.paid` | Norbix Payments reports a payment order paid (Montonio / Neopay, test mode) |

The other workflows are started by the Scheduler (`scheduler/*.json`), by
another workflow (`workflow.start`) or by the shop's server (the SDK's
`invokeCodeWorkflow`: "Order paid" for a simulated payment, "Box order" right
after someone subscribes).
