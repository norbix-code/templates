# Integrations: what to connect

Never put a key in this repo. Keys go into Norbix Cloud by you, or into the
CLI by you on your own machine. `npm run setup` writes only the shop server's
own API key, straight into your `.env.local`.

| Module | Needed? | Default `npm run setup` makes | Real one (optional) |
| --- | --- | --- | --- |
| Email | yes (order paid, cart reminders, low stock, monthly box, password reset) | the sandbox "Test Me": every email is made and listed in Cloud → Emails → Campaigns, nothing reaches an inbox | SendGrid, Mailgun, SES, SMTP… `npm run setup -- --sendgrid-from you@yourdomain.com --sendgrid-name "Your shop"` adds SendGrid with a **placeholder key** (switched off, not the default); put the real key in Cloud and make it the default |
| Payments | optional | the module on, no provider: the shop **simulates** the payment step (and says so on every page) | **Montonio** (card, bank link, Apple Pay, Google Pay) or **Neopay** (bank link), in **test mode**: Norbix's own payment-order checkout works with these two. You create the provider's sandbox account and put its keys in Norbix Cloud → Payments (Montonio: access key + secret key; Neopay: project ID + project key; sandbox on); then `PAYMENTS=norbix` (setup/README.md, step 8) |
| Files | optional | nothing: a storage needs your own cloud account | your S3 bucket, connected **keyless** (no stored key): `npm run setup -- --only files,designs,photos --bucket <bucket> --aws-profile <profile>`; for product photos you upload instead of the drawn pictures, and the makers' print files and code |
| Scheduler | yes | two tasks: "Cart reminders" (every 15 min) and "Monthly kit box" (daily 06:00 UTC) | — |
| SMS, push | not used | nothing | add an SMS template for "your parcel is in the locker" if you want |
| AI model | not used | nothing | — |
| Parcel carriers (DPD, Omniva) | not a Norbix integration | the public locker directories in `src/data/parcel-lockers.json` (`npm run lockers` refreshes them); **booking a parcel is simulated** | your carrier contract's API, called from `server/staff.ts` or a Norbix workflow |
