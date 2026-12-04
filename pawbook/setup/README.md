# Setting Pawbook up in a Norbix project (for AI tools)

You are setting up Pawbook, a vet clinic CRM, in the user's own Norbix project.
Everything Norbix needs is described in `setup/norbix/`, one file per thing.
`npm run setup` applies it with the Norbix CLI; the steps below say what it
does, so you can also do a step by hand with the CLI or the Norbix MCP tools.

**Stop and ask the user** before you: create test users (staff logins and 25
made-up owners), connect anything that costs money (a real SMS or email
provider), or create an AWS bucket in their account. Never write their project
id, keys or bucket names into a committed file: they go to `.env.local`.

## 0. Before you start

1. The user has a Norbix project and connected you to it (Norbix Cloud →
   Project → Integrations → Connect your AI). Read the project context first:
   MCP `get_ai_context`, or CLI `norbix ai context`.
2. Sign the CLI in for that project, and show the user the link it prints:

   ```bash
   norbix login --project <pr_id> --region <region> --no-browser
   ```

3. `cp .env.example .env.local` and fill in `PROJECT_ID`, `NORBIX_REGION`,
   `NORBIX_PROFILE` (if the user named one) and `APP_URL`. Ask whether they want
   pet records (files) in an S3 bucket of their own (`FILES_BUCKET`,
   `AWS_PROFILE`), and whether they want a SendGrid integration
   (`SENDGRID_FROM`). Both are optional.
4. `npm install`, then `npm run setup -- --dry-run`: it prints every change
   it would make and changes nothing. Show the user the list.

## 1. Apply

```bash
npm run setup
```

Safe to run again: what exists is found by name (or by the id in
`setup/.state.json`) and updated or kept. One step only:
`npm run setup -- --only templates,workflows`. The steps, in order:

| # | Step | From | CLI (what apply.mjs runs) | MCP tools that do the same | Check after |
| --- | --- | --- | --- | --- | --- |
| 1 | project | `norbix/project.json` | `project set-colors`, `project admin-portal set-url`, `module enable email\|sms\|files\|scheduler\|code\|logs`, `membership settings authorization set --invite-only true --anyone-can-sign-up false --registration-role "Pet owner"` | `update_project_main_color`, `update_project_accent_color`, `update_project_admin_url`, `enable_email`, `enable_sms`, `enable_files`, `enable_scheduler`, `enable_code`, `enable_logging`, `get_authorization_settings` | `norbix project health` |
| 2 | messaging | `norbix/integrations.md` | `email\|sms integration save --provider Sandbox`, `… integration default` | `create_fake_email_integration`, `create_fake_sms_integration`, `set_emails_integration_as_default`, `set_sms_integration_as_default` | `norbix sms integrations` shows "Test Me" as default |
| 3 | files (optional) | `.env.local` `FILES_BUCKET` | `aws s3api create-bucket`, CORS for `APP_URL`, `integrations keyless-setup files aws`, `aws cloudformation deploy`, `files integration save --provider AwsS3 …` | `get_keyless_integration_setup`, `save_files_integration`, `test_files_integration` | `norbix files integration test <id>` |
| 4 | schemas | `norbix/schemas/*.json` (schema, form, list columns) | `db schema create --name … --file … --ui-file … --settings …`, `db schema publish` | `save_database_schema`, `publish_database_schema`, `update_database_schema_list_settings` | `norbix db schemas` lists owners, treatments, products, pets, visits |
| 5 | notifications | `norbix/notifications/offers.json` | `hub account notifications group save`, `… tag save` | `save_notifications_group`, `save_notifications_tag` | a Marketing template with tag `offers` saves without the "nobody receives it" warning |
| 6 | roles | `norbix/roles/*.json` | `users policies create\|update`, `users roles create`, `identities create --name "Clinic automations"` | `create_policy`, `update_policy`, `create_role`, `update_role_policies` | `norbix users roles` |
| 7 | templates | `norbix/templates/*.json` + `.sms.txt` / `.mjml` | `sms template create\|update`, `email template create\|update --engine Mjml` | `create_sms_template`, `update_sms_template`, `create_email_template`, `update_email_template` | `norbix sms templates` |
| 8 | workflows | `norbix/workflows/*.yaml` (`${…}` filled with the ids above) | `code workflows validate`, `… save`, `… publish`, `… enable` | `validate_code_workflow`, `save_code_workflow`, `publish_code_workflow`, `enable_code_workflow` | `norbix code workflows invoke <id>` runs green |
| 9 | scheduler | `norbix/scheduler/*.json` | `scheduler save workflow --cron … --execution-identity … --initiator …` | `save_scheduler_task` | `norbix scheduler list`: three tasks, enabled |
| 10 | portal | – | `users register --service --name "Pawbook app" --role "Admin Portal Manager"`, `project admin-portal set-service-user`, `users api-keys issue` | `assign_admin_portal_service_user`, `list_service_user_api_keys` | `.env.local` has `API_KEY` (never print it) |

At the end apply.mjs writes the ids the app needs to `.env.local`.

## 2. Demo data (ask first)

```bash
npm run seed -- --with-users
```

makes 3 staff logins (passwords in the git-ignored `demo-logins.local`) and 25
made-up owners as Norbix users with the role **Pet owner**, then 40 pets, a
year of visits, treatments and products. **Ask the user before you run it with
`--with-users`.** Without the flag it writes records only and stops if the
people are missing. `npm run reset` empties the five collections and writes them
again with today's dates (no new users).

## 3. Run and check

```bash
npm run dev
```

Open <http://localhost:3212>, sign in as Emma (Reception) from
`demo-logins.local`. Then check the story once (or `node scripts/story.mjs`,
which does it in a headless browser and saves screenshots):

1. Week: today's visits, a birthday, vaccines due.
2. A pet page: history, weight, needs.
3. As a vet, finish today's visit and book the next one.
4. Offers → a product → Send: Norbix's results show "sent" and "said no".
5. Reminders: `norbix code workflows invoke <Vaccine reminders id>`, then
   `norbix sms campaigns`: a text with the pet's name and the due date.

## Things Norbix needs that are easy to miss

- A Norbix user receives SMS; a contact without a login cannot be a campaign
  recipient. That is why owners are users with the role Pet owner.
- An SMS template cannot use `@Model.User.*`; values go in as campaign tokens.
  In a workflow, `mappedTokens` need `"resolver": "Custom"` or they render empty.
- Creating a campaign needs `project:read` on `project:settings:all` (in the
  Reception and automation policies).
- `getUsers({ roleNames })` takes role ids, not names.
- A scheduler task made by a service user needs `--initiator`.
