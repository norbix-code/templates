# Triggers

Shoebox has no stand-alone schema, file or membership triggers. Each workflow carries its own
start condition (`trigger:` in `workflows/*.yaml`):

| Workflow | Starts when |
|---|---|
| Invoice inbox | a row is inserted in `inbox_invoices` with a file and status `uploaded` |
| Bank statement | a row is inserted in `bank_statements` with a file and status `uploaded` |
| Invoice messages | an `inbox_invoices` row is updated and `messages_count` grew |
| Bank statement messages | a `bank_statements` row is updated and `messages_count` grew |
| Daily summary to Mia | no trigger: the Scheduler task in `scheduler/invoice-summary.json` |
