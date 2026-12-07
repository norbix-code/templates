# Integrations Restora uses

What to connect in your Norbix project, which ones are optional, and the
sandbox default. No key is ever stored in this repo: keys go into Norbix
itself (Cloud or CLI) or, for the setup scripts only, into your git-ignored
`.env.local`.

| Integration | Needed for | Required? | Default / sandbox | Costs money? |
| --- | --- | --- | --- | --- |
| Database | everything | yes | the project's own database (always there) | no |
| Membership | sign-in, roles | yes | always there | no |
| Files (a storage) | photos on cards | for photos | none: connect one | your cloud's storage prices |
| AI model (LLM) | the AI step that compares offers | for AI cards | none: needs your key | yes, per call at your provider |
| Web search | finding offers | for AI cards | Exa's hosted search, no key | no (rate limited); a key has a free tier |
| Email, SMS, push | nothing in the story | no | sandbox "Test Me" (made when the module is turned on) | no |
| Payments | nothing: Restora never buys | no | none | – |

## Files (card photos)

Any Norbix Files provider works (AWS S3, Azure Blob, Google Cloud Storage…).
Connect it **keyless**: Norbix signs a short token and your cloud trusts it,
so no access key is stored.

1. `norbix integrations keyless-setup files aws --project <pr_…>` prints a new
   integration id and the CloudFormation / Terraform file for your bucket.
2. Create a private bucket. Allow CORS only for the app's address
   (`http://localhost:3213` while you try it, then your real address, and
   every address in `EXTRA_ORIGINS`):
   methods GET, PUT, HEAD; headers `*`; expose `ETag`.
3. Deploy the printed template in your cloud account (it makes a role that
   trusts only that integration). If your account already has the Norbix
   OIDC provider, set `CreateOidcProvider=false`.
4. Save it with the printed id:
   `norbix files integration save --provider AwsS3 --id <int_…> --name "Card photos" --config '{"bucketName":"<bucket>","region":"<region>","roleArn":"<RoleArn output>"}' --project <pr_…>`
5. Check it: `norbix files integration test <int_…> --project <pr_…>`, then make
   it the default: `norbix files integration default <int_…> --project <pr_…>`.
6. `npm run setup` writes `FILES_INTEGRATION_ID` into `.env.local`.

An AI tool: this creates cloud resources in the user's account. Ask first.

## AI model (the comparison step)

The workflow "Find part offers" has one AI step. Norbix needs an LLM
integration made the default; without one the workflow cannot be saved, and
`npm run setup` skips it and says so. The person adds their own key, in Norbix
Cloud (the project's LLM integrations) or with the CLI, the key in a local
file that is not committed (`llm.json` = `{"apiKey": "<key>"}`):

```bash
norbix ai llm save --provider OpenAI --name "AI model" --model <model> --default --config @llm.json --project <pr_…>
```

Other providers: Anthropic, Google, Mistral, Groq, OpenRouter, Grok, Ollama
(`norbix ai llm save --help`). Each search is one model call. Then run
`npm run setup` again: it creates the workflow and its trigger.

An AI tool: never ask the person to paste the key into the chat; give them the
command or the Cloud page.

## Web search (Exa)

`npm run setup` connects Exa's hosted search MCP server
(`https://mcp.exa.ai/mcp`) through Norbix's "MCP server" marketplace
connector, with no key, and adds the function "Search part offers"
(`marketplace/web-search.json`). Without a key it is rate limited: fine for
trying, not for daily use. With a key from exa.ai, put `EXA_API_KEY=` in
`.env.local` before the first `npm run setup` (it is stored in Norbix as the
connection's bearer token, never in this repo), or replace it later with
`norbix code marketplace connections secrets …`.

Another search: any MCP server with a search tool works the same way (a new
connection and function); change `marketplace/web-search.json` and the
workflow's `search` step.

## Email, SMS, push

Not used by the story. `npm run setup` turns the modules on, which makes
their sandbox ("Test Me") integrations: messages are processed but not
delivered. Connect a real provider (SendGrid, Twilio, APNs / Firebase…) in
Norbix Cloud only if you add notifications.
