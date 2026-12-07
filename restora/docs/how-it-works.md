# How Restora works

The app is a Next.js and React web app with no database, user table or file
storage of its own. It talks to Norbix only through the SDK (`@norbix.ai/ts`,
with Redux Toolkit Query hooks from `@norbix.ai/react-redux`). Its own server
part is the starter's: sign-in pages and a proxy that adds the project's
service key. Everything Norbix holds is defined in `setup/norbix`.

## Which Norbix module does what

| Need | Norbix | How |
| --- | --- | --- |
| Sign-in, sessions | Membership | the starter's sign-in pages; a session lasts 12 hours |
| Ray sees everything, a mechanic only their cards | Membership roles + record owners | roles **Owner** and **Mechanic** (`setup/norbix/roles`); `cards` has a record owner; giving a card to a mechanic makes them its owner (`changeResponsibility`); the Mechanic policy allows only `readOwn` / `updateOwn` |
| The board's data | Database | collections `cars`, `part_groups`, `cards`, `offers` |
| The plan from Ray's AI tool | AI tools (MCP server or CLI) | `insert_record`, `insert_many_records`, `find_records`, `change_record_responsibility` (`setup/seed.mjs`) |
| Photos on cards | Files | the browser gets an upload link and sends the photo straight to your storage; the card keeps the file id; photos open through short signed links |
| AI card → offers | Workflows + their trigger | **Find part offers**, starts when an AI card turns `searching` |
| The web search | Marketplace | an "MCP server" connection to Exa's search and the function "Search part offers" |
| The comparison | AI step (`ai.invoke`) | your LLM integration; the answer is checked against a JSON schema |
| Brand colours | Project | main `#B91C1C`, accent `#1E3A8A` |

## The data

| Collection | Fields that matter |
| --- | --- |
| `cars` | `name` (shown), `search_name` (what the search uses: year, make, model, body), year, body, colour, customer, `arrived_on` |
| `part_groups` | `name`, `car`, `position` (column order) |
| `cards` | `title`, `details`, `car`, `part_group`, `position`, `assignee_kind` (`person` / `ai`), `assignee` (a user), `status`, `part_name` (AI cards), `photos`, `search_results`, `ai_summary`, `ai_error`, `chosen_offer` |
| `offers` | `card`, `rank`, `shop`, `product_title`, `url`, `price` (value + currency), `price_text` (as the page wrote it), `condition`, `why` |

Card states: `todo`, `in_progress`, `waiting_for_part`, `done`; AI cards also
`searching`, `offers_ready`, `search_failed`.

## The flow of an AI card

1. Ray presses **Find offers**: the app sets the card to `searching`.
2. The trigger starts **Find part offers** (only for an AI card that just
   turned `searching`, so the workflow's own writes never start it again).
   It runs as the service user "Board automations".
3. **Read the car** → **Write the search** ("front grille for a 1967 …
   coupe, for sale in an online shop") → **Is the car known?** (if not, the
   card fails, nothing is searched).
4. **Search the web**: the marketplace function calls Exa; the answer is text,
   page by page (Title, URL, highlights with prices and stock).
5. **Compare the offers (AI)**: at most three priced pages, ranked; URL and
   price copied from the text; checked against a JSON schema.
6. The card's older offers are removed, the new ones written, and the card set
   to `offers_ready` with the comparison and the search text.
7. Any failed step sets the card to `search_failed` with the reason.

The app shows an offer only when its link is a URL line of the search text
saved on the card, and its price only when that price is written on that
page in the search text (`src/features/board/rules/board.ts`, unit-tested).
Nothing buys: **Choose this one** only writes Ray's pick.

A search took about 60 seconds and one model call on 2026-12-02.

## The code

Everything about the board is in `src/features/board/`:

| Folder / file | What is in it |
| --- | --- |
| `types.ts` | the records as Norbix stores them |
| `text.ts` | every word about a card's state, money, dates |
| `rules/board.ts` | columns, counters, the offer and price checks (tested) |
| `api/boardApi.ts` | every Norbix call, as RTK Query endpoints on the SDK slice; `api/files.ts` the photo upload |
| `hooks/` | `useWho` (Ray or a mechanic), `useBoard` (asks every 2 s while a search runs or the board fills, else every 20 s), `useMyBoard`, `useMechanics` |
| `components/`, `pages/` | the card tile and panel, offers, photos; `BoardPage` (Ray), `MyCardsPage` (a mechanic, phone first) |

Who may read what is decided by Norbix; the app's role check only picks the
page. The starter's own guide: [starter/](starter/README.md).

## The live demo

The hosted demo at restora.norbix.io runs the same code with `DEMO_MODE=true`:
two shared logins with their own roles (view only; manager without delete or
upload), mechanic names from a server route, a daily cap on AI searches
inside the workflow, and a nightly reset through the SDK. All of it, and what
"own scope" for visitors would mean here: [demo-mode.md](demo-mode.md).

## Gaps found in Norbix while building it (2026-12-02)

| What | Exact call / answer |
| --- | --- |
| A workflow with an AI step cannot be saved, not even as a draft, without an LLM | `code workflows save` → `CM-ERRORS-WORKFLOWS-026` |
| The AI step has no tools, so it cannot search by itself | `ai.invoke` takes prompt, context, files, jsonSchema; tools exist only for agents in an approval step. Work-around: a `marketplace.invoke` step before it |
| A `database.find` `_id` filter needs `$oid`, and finds nothing without it, silently | `{"_id": "@Model.Trigger.New.car"}` → `items: []`; `{"_id": {"$oid": …}}` works |
| Field-by-field bindings in a `database.insert` document arrive as text | `"rank": "@Model.Item.Value.rank"` → `CM-ERRORS-DATABASE-039 … must be an integer`; a whole binding keeps numbers |
| Publishing needs `code:execute` on the workflow for its own identity; `validate` does not say so | `CM-ERRORS-TRIGGERS-014` |
| A `marketplace.invoke` step needs `action`, though the schema calls it `configSchema` | `CM-ERRORS-WORKFLOWS-003 Step 'search' needs an action` |
| The users list filter takes role ids only; a name gives a poor error | `getUsers({ roleNames: ['Mechanic'] })` → "Property RoleNames creation failed" |
| Policy documents with `{account}` / `{project}` placeholders are refused | `CM-ERRORS-MEMBERSHIP-019` (setup fills them in) |
| `insert_many_records` returns no ids | `{"ok":true,"data":{}}` |
| A list's default sort must be a visible column | `db schema list-settings set` → `CM-ERRORS-SCHEMA-034` |
| `users register --with-permissions` adds "Authenticated" unless `--skip-default-role` is given | the help says "exactly the --role roles" |
| A login can change its own password whatever its role (2026-12-07) | the demo viewer, with no `membership:update`, called `changePassword`: allowed |
| Deleting every row needs both a filter and a flag | SDK `deleteMany({ filter: '{}' })` → "The filter is empty…"; `allRecords: true` alone → "Property Filter is required"; both together work |
| A new project allows public sign-up | `allowAnyoneToSignUp: true` by default: anyone could register through the API and write own records; `npm run setup` now turns it off (invite only) |

## Known limits

- One car on the board (the newest).
- Lists ask again on a timer; there are no live updates.
- A card's offers are replaced on every new search; prices are those of the
  search day.
- The AI judges "new" vs "reproduction" from the page's own words (a page may
  mark a reproduction as new condition).
