# Ray talks it through with his AI tool

The conversation behind the board. Ray uses an AI coding/chat tool (here
Claude Code) that is connected to his Norbix project, through the Norbix MCP
server or the `norbix` CLI, which offer the same tools. The plan it wrote is
[plan.json](plan.json); the calls that put it on the board are in
`tool-calls.local.json` (git-ignored), written by `npm run seed` (`setup/seed.mjs`).

---

**Ray:**

> A 1967 coupe just came in on a trailer, partly in pieces. The 289 V8 is
> seized and already out of the car. Both floor pans are rusted through, and
> the lower rear quarters too; the trunk floor is soft. The front grille is
> missing, so are both front bumper brackets and one tail light lens. The
> interior is all there but worn out: split seats, no carpet, a sagging
> headliner, a cracked dash pad. The wiring is brittle and someone made a mess
> under the dash. All four brakes are seized. The customer wants a correct,
> drivable car in the original red.
>
> I have three mechanics: Daan does engines and electrics, Hannah does body,
> paint and suspension, Luis does brakes, interior and trim. Make me a
> detailed plan, part by part. Every job a card. Parts we have to find go to
> the AI: it searches the web, compares offers and puts the three best on the
> card. I decide what to buy. Then put it on my Restora board.

**AI tool:**

> Here is the plan in six groups, one board column each: Engine; Brakes &
> suspension; Body & paint; Interior; Electrical; Chrome & trim. Ten jobs per
> group, 60 cards:
>
> - **47 jobs for your mechanics**, given by trade (Daan 12, Hannah 15,
>   Luis 20). Work already behind you is marked done (freeing the engine,
>   stripping it, blasting the body, freeing the brakes, stripping the
>   interior, mapping the wiring); the carburettor, the master cylinder and the
>   floor pans are in progress; the water pump and the brake hardware wait for
>   parts.
> - **13 parts for the AI to find**: front grille, front bumper brackets,
>   tail light lens, weatherstrip kit, floor pans, lower quarter patches,
>   master cylinder, carburettor rebuild kit, fuel tank, seat upholstery,
>   carpet set, dash pad, under-dash wiring harness. Each card names the part;
>   the search adds the car.
>
> Shall I write it into the project? It adds 1 car, 6 part groups and 60
> cards, and hands each mechanic's card to that mechanic so they see it.

**Ray:** Yes, put it on the board.

**AI tool** (the Norbix tools it called, in order):

| Tool | What it did |
| --- | --- |
| `insert_record` (cars) | the car, first without `confirm` (Norbix answers `requires_confirmation`), then with `confirm: true` after Ray's yes |
| `find_records` (cars) | the new car's id |
| `insert_many_records` (part_groups) | the six columns |
| `find_records` (part_groups) | their ids |
| `insert_many_records` (cards) × 6 | ten cards per column, mechanics' cards with `assignee`, AI cards with `part_name` |
| `find_records` (cards) | the mechanics' cards |
| `change_record_responsibility` × 47 | each mechanic's card becomes theirs, so a mechanic sees only their own cards |

> Done: 1 car, 6 part groups, 60 cards on your board (47 for your mechanics,
> 13 for the AI). Open Restora; the AI cards start searching when you press
> **Find offers** on one.
