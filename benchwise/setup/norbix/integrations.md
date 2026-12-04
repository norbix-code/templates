# Integrations Benchwise uses

Connect these in your Norbix project (Norbix Cloud → the project → Integrations,
or the CLI command named). `npm run setup` checks them and says what is missing.
Never paste a key into a file of this repo or into a chat; type it in Norbix
Cloud yourself.

| What | Needed? | Sandbox / free default | What breaks without it | How |
| --- | --- | --- | --- | --- |
| **Email** | yes | "Test Me": Norbix makes it with the project; emails are kept in Cloud (Emails → Campaigns → a message → Preview in browser) and delivered nowhere | nothing; with a real provider (SendGrid, Azure, SMTP) the emails really go out | Cloud → Emails → Integrations; `norbix email integration …` |
| **Files** (where CVs are stored) | yes | none: storage is in your own cloud account. For a test, an S3 bucket connected **keyless** (no stored key) | the careers form cannot store a CV | `norbix integrations keyless-setup files aws` prints a CloudFormation template that makes a role only this integration can use; deploy it with `CreateOidcProvider=true` the first time in that AWS account; then `norbix files integration save --provider AwsS3 --id <the id it printed> --config '{"bucketName":"…","region":"…","roleArn":"…"}'` and `norbix files integration default <id>`. Bucket: private, CORS only for your app's address (PUT, GET) |
| **AI model** | yes, for the triage | none: needs your own key (OpenAI, Anthropic, Azure OpenAI, …); every CV is one model call | `npm run setup` skips the workflow "CV triage"; CVs stay "Received" | Cloud → AI → Integrations → add an LLM integration and make it the default; then run `npm run setup` again |
| SMS, push | no | — | nothing: Benchwise sends neither | — |
| Payments | no | — | — | — |

**What costs money:** the AI model calls (one per CV, two when the first answer
does not fit the JSON schema), the storage in your cloud account, and a real
email provider if you connect one. The sandbox email costs nothing.
