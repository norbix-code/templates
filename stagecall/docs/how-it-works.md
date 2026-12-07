# How Stagecall works

The app is a Next.js / React front end. Everything behind it is a Norbix
project: sign-in, data, files, emails, workflows, the scheduler and webhooks.
The app has no database, user table, file storage, mail sender or cron of its
own, and talks to Norbix only through the SDK (`@norbix.ai/ts`,
`@norbix.ai/react-redux`). The whole Norbix side is described in
`setup/norbix` and applied by `npm run setup`.

## Which Norbix module does what

| Need | Norbix module | In `setup/norbix` |
| --- | --- | --- |
| Sign-in, sign-up, invitations | Membership; sign-up makes an Attendee, organisers invite Speakers | `project.json` (signUp) |
| Who may see and change what | Roles and policies: Organiser, Speaker, Attendee; "own records" for speakers, talks, attendees, tickets | `roles/`, `schemas/*.json` (settings) |
| Data | Database: six collections with references between them | `schemas/` |
| Slides | Files: a storage you connect (S3, keyless); the browser uploads straight to it | `integrations.md` |
| Proposal answered by email | Workflow **Proposal review** (waits for the organiser's approval) + Email | `workflows/proposal-review.yaml`, `templates/talk-*.mjml` |
| Moved talk tells its speaker | Workflow **Talk moved** + Email | `workflows/talk-moved.yaml`, `templates/talk-moved.mjml` |
| Each sale to the volunteers' chat | Workflow **Ticket sold** + Webhooks | `workflows/ticket-sold.yaml`, `webhooks/volunteers-chat.json` |
| Room plan the day before | Scheduler → workflow **Room plans** → **Room plan email** per ticket + Email | `scheduler/room-plans.json`, `workflows/room-plan*.yaml`, `templates/room-plan.mjml` |
| Card payment | Payments (Stripe, test mode) → workflow **Ticket paid** | `workflows/ticket-paid.yaml` (published only with `--with-payments`) |
| Brand in emails | Project brand colours (`@Model.Nbf.BrandMainColorOrDefault`) | `project.json` (brand) |

## The data

```
rooms ◄── slots ◄── talks ──► speakers
                      ▲
attendees.plan ───────┘
attendees ◄── tickets
```

| Collection | Holds | Owner |
| --- | --- | --- |
| `rooms` | name, floor, seats, where it is on the venue map (percent) | – |
| `slots` | day, starts, ends (the programme's local times, as text), room | – |
| `speakers` | name, email, company, country, bio, login | the speaker |
| `talks` | title, abstract, level, track, speaker (+ name and email copied for the emails), status, slot, slides (file), organiser's note | the speaker |
| `attendees` | badge name, email, company, login, room plan (talks) | the attendee |
| `tickets` | attendee, kind, price (EUR), status, card payment id, paid at | the attendee |

Status values are fixed lists the app and the workflows branch on:
talks `submitted → in_review → accepted / declined`, tickets
`reserved → paid`.

## The flow of a proposal

1. The speaker's page stores the slides in Norbix Files and adds the talk
   with status `submitted` (the speaker owns the row).
2. **Proposal review** starts on that new record: sets `in_review`, then
   **waits** for the organiser's approval (key `talk-<id>`, at most 7 days).
3. Noor presses Accept or Decline: the app writes her note on the talk and
   answers the waiting run (`resumeCodeWorkflowRunByKey`).
4. The workflow sets `accepted` / `declined`, reads the talk again, a
   transform step `who` picks the first name, title and note, and the email
   goes to the speaker.

## The flow of a moved talk

The app changes the talk's `slot`. **Talk moved** starts only when an
accepted talk's slot is different from before: it reads the new and the old
slot and the rooms, writes "Friday 19 March, 14:30–15:15" (the workflow
sandbox has no date library, so the weekday is worked out by hand) and emails
the speaker.

## The flow of a ticket

1. The attendee's page saves their attendee row and a ticket `reserved`, then
   opens the Stripe Payment Link with the ticket id as `client_reference_id`.
2. Stripe tells Norbix (payments webhook); **Ticket paid** marks the ticket
   `paid` (waits for Stripe test keys: see the README).
3. **Ticket sold** starts on the change to `paid`, counts the tickets sold and
   calls the webhook destination "Volunteers chat" with the line in
   `data.custom.text`. Deliveries are signed (`x-norbix-signature`).

## The day before

The Scheduler task "Room plans the day before" (17 March 2027, 16:00 UTC)
starts **Room plans**, which starts one **Room plan email** run per paid
ticket (5 at a time). Each reads the attendee's starred talks, the slots and
the rooms, puts them in time order and emails the plan.

## The code

| Folder / file | What is in it |
| --- | --- |
| `src/features/conference/types.ts` | the records as Norbix stores them |
| `src/features/conference/rules/schedule.ts` | the grid, free slots, room plan, clashes: plain functions with tests |
| `src/features/conference/api/conferenceApi.ts` | every Norbix call, as RTK Query endpoints added to the SDK's slice |
| `src/features/conference/hooks/` | `useWho` (organiser, speaker or attendee), the lists |
| `src/features/conference/pages/` | one file per screen; `ConferenceHome.tsx` picks it by role |
| `app/api/stagecall-config/route.ts` | the ids and links from the env file the pages need (no secrets) |
| `setup/` | the Norbix definition and the setup, seed and reset scripts |
| `scripts/demo-run.mjs` | the whole story in a headless browser, with screenshots |

## The live demo

With `DEMO_MODE=true` (only the hosted demo at stagecall.norbix.io) the
sign-in page offers two shared logins, `demo-viewer` and `demo-manager`, whose
limits are Norbix policies; ticket purchases are imitated (paid at once, no
provider); sign-up is off, in the app and in Norbix. Visitors do not get their
own records yet: everything a demo login sees is shared, and the nightly
`npm run reset -- --demo` replaces it. Details: [demo-mode.md](demo-mode.md).
