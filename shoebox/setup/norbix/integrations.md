# Integrations Shoebox uses

What to connect in your Norbix project, in the order `setup/apply.mjs` handles it.
No key is ever written in this repo: a key goes into Norbix Cloud (or the CLI
prompt) by the person who owns it.

| Integration | Needed? | Default / sandbox | What setup does | What you do |
|---|---|---|---|---|
| **Database** | yes | the project's own (always on) | creates the 4 collections and the taxonomy | nothing |
| **Membership** | yes | always on | invite-only sign-up, roles Accountant and Office automations | switch the **Invitation** email on (Cloud → Membership → Authorization); the CLI has no switch for it |
| **Files** | yes | none: a storage must be connected | with `--bucket <your S3 bucket> --aws-profile <profile>`: a keyless AWS S3 integration (a CloudFormation stack gives a role only this integration may use; no key is stored) | own an S3 bucket (private, CORS for your app's address), or connect any other Files provider in Cloud and make it the default |
| **AI model (LLM)** | yes, for the reading | none | nothing: the workflows "Invoice inbox" and "Bank statement" wait until one exists | add one in Cloud → AI → LLM integrations with **your own provider key** (OpenAI was used here), make it the default, then `npm run setup -- --only workflows`. Each file read is one model call |
| **Email** | yes | sandbox "Test Me": every email is made and listed in Cloud, nothing leaves Norbix | makes the sandbox the default | optional: real sending. `npm run setup -- --sendgrid-from you@yourdomain` adds a SendGrid integration with a **placeholder key** (not the default); put the real key in Cloud, then make it the default |
| **Push** | optional (Mia's push when an invoice waits) | sandbox "Test Me" | makes the sandbox the default | for real pushes: Firebase / APNs in Cloud |
| **SMS** | not used | sandbox "Test Me" | turns the module on with its sandbox | nothing |
| **Code / Workflows** | yes | — | 5 workflows (`workflows/*.yaml`) | nothing |
| **Scheduler** | yes | — | the daily task "Invoice summary" | nothing |
| **Logs** | recommended | Norbix's own log store | turns the module on | nothing; workflow run logs show here |
| **Payments** | not used | — | nothing | nothing |

The app itself needs one more thing that is not an integration: the **API key
of the project's Admin Portal service user** (`API_KEY` in your env file). See
`setup/README.md`, step 7.
