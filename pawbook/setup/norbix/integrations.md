# Integrations Pawbook uses

What to connect in the Norbix project, which are optional, and the sandbox
default for each. No key is ever written here or in any committed file.

| Module | Needed? | Default (npm run setup) | For real use |
| --- | --- | --- | --- |
| Email | yes | the sandbox "Test Me": emails are made and listed in Cloud, not delivered | your provider (SendGrid, SES, …). With `SENDGRID_FROM` in `.env.local`, setup adds a SendGrid integration with a placeholder key: put the real key in Norbix Cloud → Emails → Integrations, then make it the default and change `integrations.email` in the workflows |
| SMS | yes | the sandbox "Test Me": texts are made and listed in Cloud (Accepted / Blocked), not delivered | Twilio, Vonage, … in Norbix Cloud → SMS → Integrations; ask the user, it costs money |
| Files | optional | none: "Add a file" stays hidden | a private S3 bucket (`FILES_BUCKET`, `AWS_PROFILE`): setup makes it, sets CORS for `APP_URL` and connects it keyless (a CloudFormation role only this integration may assume) |
| Push | no | – | – |
| AI model | no | – | – |
| Payments | no | – | – |

The scheduler, workflows, database and membership need no integration: they are
part of every Norbix project.
