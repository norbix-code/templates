# How to use Shoebox

Two kinds of people use Shoebox: **Mia**, the bookkeeper, and **her clients**,
who send her their invoices. The test logins are in `demo-logins.local`
(git-ignored; made by `npm run seed -- --users`). Open <http://localhost:3210>.

![Sign-in at phone width](images/sign-in-phone.png)

## As a client (Sarah, Marcus or Tom)

1. **Sign in.** You see **Your invoices**, grouped by month.

   ![Sarah's invoices](images/sarah-4-done.png)

2. **Your company.** Fill in company name, contact, VAT id and address once.
   Mia sees it on your row, and the rules use it to spot an invoice made out
   to someone else.
3. **Send one invoice.** **Choose files** for a PDF, or **Take a photo** (at
   phone width it opens the camera).
4. **Send a pile.** Drag several files onto the drop area. Each file gets its
   own row: Uploading → Uploaded → Processing → **Processed**, or **Adjustments
   required** with the reason in plain words. Sample files: `demo-files/sarah`,
   `demo-files/marcus`, `demo-files/tom`.
   - The same file again shows **Sent twice** and is not read again.
   - A file of the wrong type (`demo-files/edge`) is refused with a sentence
     that says why.
5. **Open an invoice** (click its file name): what was read, why it needs
   another look, and a **conversation** with Mia. Mia gets an email when you
   write.

   ![An invoice opened](images/sarah-detail.png)

6. **Send a new file for this one** when Mia or the rules asked for a better
   copy: the new file is read, the old row becomes "Replaced".
7. **Bank statements**: send a PDF, a photo or your online bank's CSV export.
   Every payment is matched to an invoice, or marked "No invoice"; when Mia asks
   for a missing invoice, press **Send the invoice** on that line.

   ![Bank statement](images/sarah-bank.png)

Shoebox works at phone width:

![At phone width](images/sarah-phone-1-signed-in.png)

## As Mia (the bookkeeper)

1. **Sign in.** **Invoices** shows every client's files by client and month.
   An invoice that **waits for your decision** is on top.

   ![Mia's invoices](images/mia-1-signed-in.png)

2. **Decide.** Open it: what was read and why it waits (made out to another
   company, sums that do not add up, a credit note, an unknown currency).
   **Approve** marks it processed; **Send back** tells the client by email.
   You also get an email and a push when one starts waiting.

   ![Mia's decision](images/mia-detail.png)

3. **Clients.** Your clients list. **Invite** a client: they get a sign-in of
   their own (the invitation email must be on in Norbix Cloud).
4. **Bank.** Every client's statements with the matching result. Confirm a
   "Possible match", link another invoice, or **Ask for the invoice**.

   ![Mia's bank view](images/mia-bank.png)

5. **Export.** Pick a client and a month: **Excel**, **CSV** or **Xero bills**.

   ![Export](images/mia-tab-export.png)

6. **Every day at 17:00 UTC** you get one email: what came in over the last 24
   hours and what waits for you. On a quiet day, none.

## In Norbix Cloud

- **Code → Workflows → Invoice inbox**: every run, step by step, with what the
  model answered and what the rules decided.
- **Emails → Campaigns**: every email sent (with the sandbox integration they
  are made and listed here, nothing leaves Norbix); open one and preview it.
- **Database → inbox_invoices**: the rows as stored.

## Test it yourself in 10 minutes

1. `npm run dev`, open <http://localhost:3210>.
2. Sign in as Sarah, fill in **Your company**.
3. Send `demo-files/sarah` (drag the whole folder's files). Watch them go to
   Processed; one needs another look.
4. Send one of them again: **Sent twice**.
5. Sign in as Mia: approve the invoice that waits for you.
6. Open an invoice and write a message; check **Emails → Campaigns** in Cloud.
7. As Sarah, send `demo-files/sarah-bank/transactions_2026-11.csv`; as Mia,
   open **Bank**.
8. As Mia, **Export** Sarah's month to Excel.

Every file you send is one AI model call (two when the model's first answer
does not fit the JSON shape and the step asks again).

## Back to a clean demo

```bash
npm run reset
```

empties every inbox; `npm run reset -- all --refill` sends the demo piles and
two statements again (16 model calls), with one invoice waiting for Mia: the
state for a recording. The screens can be driven by script (a headless
browser; saves screenshots to `screenshots/`):

```bash
node scripts/demo-run.mjs sarah demo-files/sarah
```

```bash
node scripts/demo-run.mjs mia --approve --export
```
