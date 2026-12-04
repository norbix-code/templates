# Integrations: what to connect

Never put a key in this repo. Keys go into Norbix Cloud by you, or into the
CLI by you on your own machine.

| Module | Needed? | Default `npm run setup` makes | Real one (optional) |
| --- | --- | --- | --- |
| Email | yes | the sandbox "Test Me": every email is made and listed in Cloud → Emails → Campaigns, nothing reaches an inbox | SendGrid, Mailgun, SES, SMTP… `npm run setup -- --sendgrid-from you@yourdomain.com --sendgrid-name "Your conference"` adds SendGrid with a **placeholder key** (switched off, not the default); put the real key in Cloud and make it the default |
| Files (the slides) | yes | nothing: a storage needs your own cloud account | your S3 bucket, connected **keyless** (no stored key): `npm run setup -- --bucket <bucket> --aws-profile <profile>`; needs the AWS CLI signed in; it deploys a CloudFormation role only this integration may use and sets the bucket's CORS to `APP_URL`. Or connect any storage in Cloud → Files and make it the default |
| Webhooks | yes, for "each sale to the volunteers' chat" | the destination "Volunteers chat" at `VOLUNTEER_CHAT_WEBHOOK` | your team chat's incoming webhook; for a test, a free endpoint such as webhook.site (no sign-up) |
| Payments | optional | the module on, no integration | **Stripe in test mode** (see `setup/README.md`, step 8). Norbix's own order checkout works with Montonio or Neopay only, so Stripe goes through a Payment Link and Stripe's webhook to Norbix |
| SMS, push | not used | nothing | — |
| AI model | not used | nothing | — |
