# How Shoebox works

Shoebox is a Next.js app with no database, user table or file storage of its
own. Everything a person signs in to, every record, file, email and run lives
in a Norbix project. The app talks to Norbix only through the SDK
(`@norbix.ai/ts`, with `@norbix.ai/react-redux` for the React hooks). The
project's definition is in [`setup/norbix`](../setup/norbix).

## Need → Norbix module

| Need | Norbix module | In Shoebox |
|---|---|---|
| Sign-in, invitations, who sees what | Membership | invite-only sign-up; role **Accountant** (Mia), built-in **Authenticated** (clients, own data only); `setup/norbix/roles` |
| The data | Database | `inbox_invoices`, `bank_statements`, `client_profiles` (each client owns their rows), `office_clients` (Mia's list), taxonomy Expense categories |
| The invoice and statement files | Files | a private S3 bucket reached without a stored key; the browser uploads straight to it through an upload link from Norbix |
| Reading a file | AI (LLM integration) + Workflows | the `ai.invoke` step: the file goes to the model, the answer must fit a JSON schema |
| Mia's rules, waits and approvals | Workflows | **Invoice inbox**, **Bank statement**, **Invoice messages**, **Bank statement messages**, **Daily summary to Mia** |
| Emails and push | Email, Push | 5 email templates and 1 push template in the project's brand colours; sandbox "Test Me" by default |
| Every day at 17:00 | Scheduler | task "Invoice summary" starts "Daily summary to Mia" |
| Run logs | Logs | each workflow step's log lines |

## The data model

| Collection | Owned by | Fields |
|---|---|---|
| `office_clients` | Mia's office (no record owner) | name, first_name, company, email, phone, stage, service, notes, **login** (the client's user) |
| `client_profiles` | the client | company_name, contact_name, phone, tax_id, address, login |
| `inbox_invoices` | the client who sent the file | file, file_name, file_hash, status, uploaded_by, client; what was read: supplier, supplier_tax_id, invoice_number, document_type, language, bill_to, invoice_date, month, amount, tax, tax_lines, total, category (a term of Expense categories), confidence, ai_answer; the decision: problem, problem_detail, decided_by, read_error; a new file: replaces, replaced_by, duplicate_of; the conversation: messages, messages_count |
| `bank_statements` | the client | file, file_name, status, uploaded_by, client, bank, account (last 4), currency, period_from, period_to, opening_balance, closing_balance, lines, lines_count, balance_check, links (Mia's own matches), messages, messages_count |

An invoice's `status`: `uploaded` → `processing` → `processed`, or
`adjustments_required` (back with the client, with `problem`), or
`waiting_for_review` (waits for Mia); also `duplicate` (sent twice, not read)
and `replaced` (a new file was sent for it).

## The flow of one invoice

1. **The client's page** checks the file (type, size, SHA-256 against the
   client's earlier files), asks Norbix Files for an upload link, sends the file
   straight to the storage and inserts an `inbox_invoices` row with status
   `uploaded`.
2. **The workflow Invoice inbox** starts on that insert
   (`setup/norbix/workflows/invoice-inbox.yaml`):
   - marks the row `processing`;
   - the AI model reads the file into a fixed JSON shape: document type,
     supplier, VAT id, number, date, made out to, currency, net, tax per rate,
     total, category, confidence, problems. It only reads; it never decides;
   - finds the client in `office_clients` by the uploader;
   - **Mia's rules** (C# in the step `rules`) decide: a missing date, total or
     supplier → back to the client; made out to another company, sums that do
     not add up, an unknown currency, a credit note → wait for Mia; else
     processed. They also set the month in the books and the category term;
   - writes the result on the row;
   - back to the client → one email about that one file; wait for Mia → an
     approval wait assigned to her, with an email and a push. Her **Approve** or
     **Send back** in the app answers the wait; a week without an answer sends
     it back.
   - Any failed step marks the row `adjustments_required` with the error kept
     in `read_error` (shown to Mia only), so no file stays "processing".
3. **The page** asks Norbix again every 2 seconds while a file is on its way
   (every 20 seconds otherwise) and shows the new state.
4. **Messages**: the client or Mia writes on an invoice → `messages_count`
   grows → the workflow Invoice messages emails the other side.
5. **Every day at 17:00 UTC** the Scheduler starts Daily summary to Mia: what
   came in over 24 hours and what waits for her; nothing on a quiet day.

A bank statement goes the same way (workflow Bank statement): the model lists
every transaction, the rules check opening + lines = closing, and the lines are
kept on the row. Matching payments to invoices happens in the browser
(`src/features/inbox/rules/match.ts`), so a new invoice covers a payment at once:

| Result | When |
|---|---|
| Invoice found | same currency and amount to the cent, dated 10 days before to 90 days after the invoice; nearest date first; one invoice per payment |
| Possible match | the supplier's name is in the bank line, or the same currency and an amount within 1 %; Mia confirms or links another |
| No invoice | Mia presses **Ask for the invoice** (a message, emailed to the client); the client presses **Send the invoice** on that line |
| Money in | a deposit that is not a credit note's refund |
| Linked by Mia | her own link, kept on the statement |

## Who may read what

Norbix decides, through roles and policies (`setup/norbix/roles`):

- **A client** (built-in role Authenticated): creates rows in their own
  collections and reads and changes only rows and files they own.
- **Mia** (Accountant): reads and updates every client's invoices, statements,
  profiles and the clients list, reads the files, answers the approval waits,
  invites clients.
- **The workflows** run as the execution identity "Office automations".

The app's own role check (`src/features/inbox/hooks/useWho.ts`) only picks the
pages and the menu. `node scripts/check-access.mjs` checks the real rules
through the API.

## The export

| Button | What |
|---|---|
| Excel (.xlsx) | one sheet: client, company, month, document type, supplier, supplier VAT id, invoice no., date, currency, net, tax, total, tax rates, category, file. Written in the browser by `src/features/inbox/export/xlsx.ts` (no library) |
| CSV | the same columns, UTF-8, comma separated |
| Xero bills (.csv) | Xero's bill and credit note import file |

The Xero file follows Xero Central, "Import bills and credit notes"
(<https://central.xero.com/0/article/Import-bills-and-credit-notes-GL>, read
2026-12-01): rows with the same InvoiceNumber become one bill; dates
DD/MM/YYYY; a credit note has a negative UnitAmount; TaxAmount is read when the
file is imported as tax exclusive. The account codes (`XERO_ACCOUNT` in
`src/features/inbox/export/exportRows.ts`) and the TaxType name ("Tax on
Purchases") must be changed to the ones in your Xero organisation.

The export reads the records with the SDK in Mia's browser (her role decides
what she may read) and builds the files there.

## Read the code

The app is the Norbix admin starter (its docs: [`docs/starter`](starter/README.md))
with one feature folder added: `src/features/inbox/`.

| Folder / file | What is in it |
|---|---|
| `types.ts` | the records as Norbix stores them and the collection names |
| `text.ts` | every sentence a person reads about an invoice, money, date and month formats |
| `rules/` | plain functions with tests: `grouping.ts` (by client and month), `match.ts` (a bank payment against the invoices) |
| `export/` | the Excel, CSV and Xero files |
| `api/` | every call to Norbix: `inboxApi.ts` (RTK Query endpoints added with `injectEndpoints`) and `files.ts` (file checks and the upload) |
| `hooks/` | what a page needs in one line: `useWho`, `useOwnInvoices`, `useAllInvoices`, `useClientsById`… |
| `components/` | status chip, file picker, invoice detail panel, message thread, statement card |
| `pages/` | one file per screen; `InboxHome.tsx` picks Mia's or a client's |

- Plain reads use the library's hooks (`useFindCollectionQuery`,
  `useUpdateOneMutation`, … in `src/services/norbix.ts`); calls with several
  steps ("store the file, then add the row", "answer the waiting workflow") are
  the app's own endpoints in `api/inboxApi.ts`.
- A change invalidates its collection's cache tag, so every list of it loads
  again.
- A Norbix token lasts 12 hours. When it ends, or Norbix answers 401, the app
  signs out and says so (`src/features/auth/session.ts`). The SDK takes the
  token from the store (`src/app/store.ts`).
- The server side is a few small routes: `app/api/inbox-config` (the ids from
  the env file), the starter's proxy and bootstrap, which hold the API key, and
  in the live demo `app/api/demo-login`, `app/api/client-logins` and
  `app/api/decide`; the key never reaches the browser.

## The live demo

The hosted demo at <https://shoebox.norbix.io> runs this app with
`DEMO_MODE=true`: two shared demo logins (view only, and a manager who works as
Mia but cannot delete, send files in, invite or read users; its Approve / Send
back goes through `app/api/decide`), their limits as Norbix policies, a nightly reset from a saved baseline, and why visitors cannot
have their own scope yet: [`demo-mode.md`](demo-mode.md).
