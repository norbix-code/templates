# Norbix templates

Working example apps built on [Norbix](https://norbix.ai). Each one solves one problem for one person, runs for real, and comes with everything your AI tool needs to set it up in **your own** Norbix project: the data, roles, email templates, workflows and triggers as files, a setup script, and a guide written for AI tools.

Pick one that looks like your idea, then follow **Get it with your AI** in its README.

| Template | For | What it shows in Norbix |
|---|---|---|
| [**Shoebox**](shoebox#run-it-with-your-ai-tool) | A bookkeeper collects clients' invoices. Clients send one photo or a whole pile; an AI model reads each one, sorts it by client and month, and asks the client when something is missing. | sign-in and roles, files, workflows, an AI step, email |
| [**Stagecall**](stagecall#run-it-with-your-ai-tool) | A developer conference in one app: speaker proposals, time slots and rooms, a venue map, tickets, and a room plan for every attendee. | roles, files, workflows that wait for a person, triggers, webhooks, payments, scheduler, email |
| [**Pawbook**](pawbook#run-it-with-your-ai-tool) | A vet clinic CRM: owners, pets and visits in one place, reminders before vaccines, birthday cards, offers only to owners who said yes. | database with relations, scheduler, SMS and email, campaigns, message preferences |
| [**Restora**](restora#run-it-with-your-ai-tool) | A classic car restoration board: an AI plan becomes cards, mechanics take theirs, and an AI step finds and compares part offers. A person decides what to buy. | your AI tool writing to the project, roles, files, triggers, workflows, an AI step |
| [**Benchwise**](benchwise#run-it-with-your-ai-tool) | HR triage: CVs read against upcoming projects, interviews proposed to project leads, and HR asks their AI "who do we have for this?" A person makes every decision. | files, an AI step, workflows that wait for a person, email, read-only AI access |
| [**Electron**](electron#run-it-with-your-ai-tool) | An electronics shop that leaves a hosted shop platform for its own: boards, sensors and robot kits, bundles ("buy a bundle and start"), promotions, DPD / Omniva parcel lockers, stock that cannot be sold twice, cart reminders and a monthly kit box. | accounts, database and stock, triggers, workflows, scheduler, payments, email |

## Get it with your AI

1. **Create a project in Norbix** at [cloud.norbix.ai](https://cloud.norbix.ai) and connect your AI tool to it: Project → Integrations → Connect your AI, and paste the prompt into your AI tool (Claude, ChatGPT, Codex, Cursor, …).
2. **Point your AI tool at a template.** For example:

   ```text
   Clone https://github.com/norbix-code/templates, work in its shoebox folder,
   read shoebox/README.md and shoebox/setup/README.md, and set this project up
   in my Norbix project <your project id>. Ask me before you create test users
   or connect anything that costs money.
   ```

3. **Try it, then make it yours.** Ask your AI to change the files in `<template>/setup/norbix` (a field, a role, an email, a workflow step) and run `npm run setup` again.

Every template also runs without an AI tool: see **Run it yourself** in its README. Each has a Dockerfile for any container platform.

## What is in each folder

```text
<template>/
  README.md        what it is, run it with your AI tool, run it yourself, deploy, use it, how it works, change it, what is real
  AGENTS.md        where an AI tool starts
  setup/           the Norbix project as files (schemas, roles, templates, workflows, triggers, scheduler) and the scripts that apply them
  docs/            how to use it, how it works
  Dockerfile, docker-compose.yml, .env.example
```

These are examples, not finished products. Each README says honestly what is real and what is not (sandbox email, test-mode payments, placeholder keys).

## Licence

MIT, see each template's `LICENSE`. The apps start from the [Norbix admin starter](https://github.com/norbix-code/admin).
