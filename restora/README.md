# Restora: a classic car restoration board on Norbix

## What it is

Ray owns a small restoration workshop with three mechanics. A 1967 coupe
comes in on a trailer, partly in pieces. Ray talks it through with his AI
tool, which makes a detailed plan, part by part. Because the AI tool is
connected to his Norbix project, the plan becomes a **board**: one column per
part group, every job a card. Some cards go to **mechanics**: each sees only
their own, on the phone, and adds a photo when a job is done. Some go to the
**AI**: "find a front grille for this model, compare offers, put the three
best on the card". A Norbix workflow searches the web, an AI model compares,
and three real offers land on the card. **Ray decides what to buy**; nothing
in Restora buys or pays.

![The board](screenshots/02-board.png)

For anyone who wants a working example of Norbix with roles and per-user
data, an AI tool writing into a project, file uploads, and a workflow that
mixes a web search with an AI step. It is a proof of concept, not a finished
product: clone it, run it on your own Norbix project, change it.

## Live demo

Try it at <https://restora.norbix.io>, no account needed. The sign-in page has
two ways in:

- **Look around**: view only. See the board, the cards, the drawn pictures
  and any offers the AI found today; change nothing.
- **Try as manager**: move cards, give a card to a mechanic or to the AI,
  run an AI parts search and choose an offer. Nothing can be deleted or
  uploaded, and nothing is bought.

**Create your own account** is not open yet. The limits are Norbix roles and
policies, not hidden buttons (`npm run test:demo-access` proves it). An AI
search is real (a live web search plus one AI model call), so the demo allows
10 a day for all visitors together; the workflow itself counts them. Shared
data goes back to its starting state every night. Social sign-in buttons are
switched off, and no search engine lists the demo. How it is built:
[docs/demo-mode.md](docs/demo-mode.md).

## Run it with your AI tool

1. **Create a project in Norbix** ([cloud.norbix.ai](https://cloud.norbix.ai))
   and connect your AI tool to it: Project → Integrations → Connect your AI,
   and copy the prompt it gives you into your AI tool.
2. **Point your AI tool at this repo**:

   ```text
   Clone https://github.com/norbix-code/templates, work in its `restora` folder, read restora/README.md and restora/setup/README.md, and set this project up in my Norbix project <pr_…>. Ask me before you create test users or connect anything that costs money.
   ```

3. **What the AI will do and ask you.** It signs the Norbix CLI in (you
   approve a link), previews the setup (`npm run setup -- --dry-run`), then
   creates the collections, roles, the web search connection and, once there
   is an AI model, the workflow. It asks you:
   - for an **AI model key**: you add it yourself in Norbix; it costs money
     per call at your provider;
   - whether to connect a **storage for photos** in your cloud account;
   - whether to create the **test users** (Ray and three mechanics);
   - whether you have an **Exa key** for the search (it works without one,
     rate limited).

## Run it yourself

You need Node.js 22 or newer and the Norbix CLI (`npm install -g
@norbix.ai/cli`), signed in for your project (`norbix login --project <pr_…>`).

```bash
npm install
```

```bash
cp .env.example .env.local
```

Put your project id in `.env.local` (`PROJECT_ID=pr_…`), then:

```bash
npm run setup -- --issue-key
```

```bash
npm run seed -- --with-test-users
```

```bash
npm run dev
```

Open <http://localhost:3213>. `npm run setup` is safe to run again; add
`--dry-run` to see what it would do. It ends with what is still to do (an AI
model, a photo storage): see
[setup/norbix/integrations.md](setup/norbix/integrations.md). Without
`--with-test-users` the board is written without mechanics.

With Docker, after `npm run setup`:

```bash
docker compose up
```

## Deploy

```bash
docker build -t restora .
```

Run the image on any container platform (port 3213) with these variables,
which `npm run setup` writes into `.env.local`: `PROJECT_ID`, `API_KEY`,
`FILES_INTEGRATION_ID`, `OWNER_ROLE_ID`, `MECHANIC_ROLE_ID` (all described in
`.env.example`). Then, in Norbix: set `APP_URL=<your address>` in
`.env.local` and run `npm run setup` again (it saves the app's address, used
in links and as an allowed origin), and add the address to your photo
bucket's CORS.

## Use it

Step by step, with screenshots: [docs/how-to-use.md](docs/how-to-use.md).

The test logins are in `demo-logins.local` (git-ignored; made only by
`npm run seed -- --with-test-users`, after you agreed):

| Who | Role | Cards |
| --- | --- | --- |
| Ray Holloway | Owner | the whole board |
| Daan de Vries | Mechanic | engine and electrics (12) |
| Hannah Clarke | Mechanic | body, paint, suspension (15) |
| Luis Ortega | Mechanic | brakes, interior, trim (20) |

`npm run reset` brings the demo board back (about 30 seconds, no AI call);
`--halfway` shows it some weeks later; `--search "front grille"` also runs one
AI search.

## How it works

The data model, the flow of an AI card and the code:
[docs/how-it-works.md](docs/how-it-works.md). Ray's conversation with his AI
tool and the plan it wrote: [setup/plan/](setup/plan/conversation.md).

| Need | Norbix module |
| --- | --- |
| Sign-in, Ray vs mechanics | Membership: roles Owner and Mechanic |
| A mechanic sees only their own cards | Database record owners + a `readOwn` policy |
| Cars, columns, cards, offers | Database: 4 collections |
| The plan written by an AI tool | Norbix AI tools (MCP server or CLI) |
| Photos on cards | Files (your storage, connected keyless) |
| AI card → web search → three offers | Workflows: trigger, marketplace step, AI step |
| The web search | Marketplace: an MCP server connection (Exa) |
| The comparison | AI step with your LLM integration |

## Change it

- **A field**: add it to `setup/norbix/schemas/<collection>.json` (schema,
  form, list columns), run `npm run setup`, then use it in
  `src/features/board/types.ts` and the page.
- **A role or who may see what**: `setup/norbix/roles/`.
- **A workflow step**: `setup/norbix/workflows/find-part-offers.yaml` (each
  step is explained at the top).
- **Another search**: `setup/norbix/marketplace/web-search.json`.
- **The demo plan**: `setup/plan/plan.json`.

Or ask your AI tool to change `setup/norbix` and run `npm run setup` again.
Checks: `npm run lint`, `npm run format:check`, `npm run typecheck`,
`npm test` (unit), `npm run test:e2e` (browser, against a fake Norbix);
`node scripts/check-access.mjs` checks who sees what on your project;
`node scripts/screens.mjs` takes the screenshots.

The app is the Norbix admin starter
([norbix-code/admin](https://github.com/norbix-code/admin), commit `ab63fb1`)
with the board added in `src/features/board/`; the starter's own guide is in
[docs/starter/](docs/starter/README.md). Main libraries: Next.js 16.4.6,
React 19.3.1, Redux Toolkit 2.16.0, `@norbix.ai/ts` 4.82.0,
`@norbix.ai/react-redux` 1.33.0, Tailwind CSS 3.4.19, Headless UI 2.2.10,
TypeScript 5.9.3.

## What is real and what is not

| Part | Real? |
| --- | --- |
| Sign-in, roles, who sees what | real; 11 API checks in `scripts/check-access.mjs` |
| The plan written through the Norbix AI tools | real calls (`setup/seed.mjs`); the plan's text was written by an AI (Claude) for this example |
| Board, assigning, states, photos | real (Norbix Database and Files) |
| Web search and the three offers | real: on 2026-12-02 the "front grille" search returned three shop pages with their prices ($75.99, $78.99, $74.95) in about 60 seconds and one model call |
| Offers and prices shown | only offers whose link the search returned, and a price only when it is written on that page in the search text (unit-tested) |
| Buying | none: Ray buys on the shop's page |
| Search provider | Exa's hosted search without a key (rate limited) unless you give a key |
| Email, SMS, push | sandbox only ("Test Me"); the story sends nothing |
| The car, the workshop, the people | made up (example.com addresses). The car's search name is a real model, so the search finds real parts; the board shows only "1967 Coupe", but the shops' product titles name the model |
| Photos in the screenshots | none yet; the app takes any photo |

## Licence

MIT, see [NOTICE](NOTICE).
