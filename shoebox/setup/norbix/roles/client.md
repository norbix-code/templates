# Clients: no role of their own

A client (Marcus, Tom, Sarah, …) has only the built-in role **Authenticated**. Its default
policies are the "own data" ones (Database, Files, Membership, Push, Payments, AI): a client
creates rows in `inbox_invoices`, `bank_statements` and `client_profiles` (these collections
have "own records" on, see `schemas/`) and reads and changes only the rows and files they own.
They cannot read `office_clients`, other clients' rows or other users.

`scripts/check-access.mjs` checks this against the live project (17 checks).
