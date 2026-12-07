# How Pawbook works

Pawbook is a Next.js app with no backend of its own. The browser talks to
Norbix through the SDK (`@norbix.ai/ts`, with `@norbix.ai/react-redux` for
Redux Toolkit Query hooks); the app's small server only passes those calls on
and holds the project's API key (the admin starter's proxy). Everything else is
Norbix, set up from the files in `setup/norbix/`.

## Which Norbix module does what

| Need | Norbix module | Where it is defined |
| --- | --- | --- |
| staff sign-in, who may do what | Membership: roles Reception, Vet; policies | `setup/norbix/roles/` |
| owners who get messages and choose offers | Membership: users with role Pet owner, their marketing preferences | `roles/pet-owner.json`, `notifications/offers.json` |
| owners, pets, visits, treatments, products | Database: five collections | `setup/norbix/schemas/` |
| lab results, X-rays | Files: a private S3 bucket, keyless | `integrations.md` |
| texts and the birthday card | SMS and Email: templates; sandbox integrations by default | `setup/norbix/templates/` |
| "every day, find who is due and message them" | Scheduler → Workflows | `setup/norbix/scheduler/`, `setup/norbix/workflows/` |
| an offer to the right owners | SMS campaign (Marketing template, tag `offers`) | `templates/offerSms.json`, the Offers page |

## The data

```
owners 1 ── n pets 1 ── n visits n ── n treatments
  │             │           └─ next_visit → visits
  └─ login ─────┴─ owner_login → a Norbix user (role Pet owner)
products: for_conditions ↔ pets.conditions
```

- Dates are Unix seconds, UTC.
- `pets.birthday` ("MM-DD") is written with the birth date, so the daily task
  can find today's birthdays with one filter.
- `pets.owner_login` is the owner's Norbix person, copied onto the pet, so a
  reminder can text them without another lookup.
- An owner's answer to offers is not a field: it is the Norbix user's marketing
  preference (`blockAllMarketingMessages` when they said no), so Norbix itself
  enforces it. Reminders are transactional and still go. (Blocking only the
  topic `offers` would be finer, but a campaign to such a person never
  completes today: see the README, gaps.)

## Who sees what (and the live demo)

Norbix decides, through the roles in `setup/norbix/roles/`:

| Role | Reads | Changes |
| --- | --- | --- |
| Reception | the clinic, people's names and offers answers | owners, pets, visits, files, offers answers; sends offers |
| Vet | the clinic | pets, visits, files |
| demo-viewer (live demo) | the clinic | nothing |
| demo-manager (live demo) | the clinic | adds and edits owners, pets, visits; no delete, no upload, no sending |

Staff names and owners' offers answers come from the app's server route
`/api/people` (read with the server key, for a signed-in caller), so no login
needs the right to list every user, which would show every visitor's email.

**Own scope for visitors who sign up.** Norbix's own-data actions
(`database:readOwn`, `updateOwn`, `deleteOwn`, `createAsUser`, on a collection
that keeps a record owner) give each login only its own records; a test with
two logins (a one-off check, since deleted) showed one cannot read or change the
other's. Shared demo rows have
no record owner, so the nightly reset replaces only those. Reading the shared
clinic and one's own records together is not something a Norbix policy can say
today, so sign-up stays closed in the demo: the options are in
[demo-mode.md](demo-mode.md).

## A visit, step by step

1. Reception or a vet books a visit (`visits`, state `booked`).
2. At 16:00 UTC the day before, the Scheduler starts **Visit reminders**: it
   finds tomorrow's booked visits and, for each, starts **One visit reminder**,
   which finds the owner's person, writes the time ("10:30") and sends the SMS
   template "Visit tomorrow".
3. At the visit the vet saves the note (`FinishVisit` in the app): the visit
   becomes `done`, a new `booked` visit is inserted and linked as `next_visit`,
   and the pet gets its new weight, next visit and, after a vaccine, its next
   `vaccine_due` (`rules/clinic.ts: nextVaccine`).
4. At 08:00 UTC, 7 days before `vaccine_due`, **Vaccine reminders** texts the
   owner "… is due for DHPP vaccine on Dec 9 …".

## An offer, step by step

1. The Offers page picks the pets whose `conditions` match the product's
   `for_conditions` (and species), and their owners (`rules/clinic.ts:
   offerAudience`).
2. **Send** makes one Norbix SMS campaign from the Marketing template "New in
   the clinic" to all those owners' people, with the product name as a token.
3. Norbix checks each person's marketing preferences: who said no is
   **Blocked**, the others are sent. The page reads Norbix's statistics for
   each campaign (sent, blocked).

## The app's code

| Folder | What |
| --- | --- |
| `src/features/clinic/` | every clinic page, its rules and its Norbix calls (see its files' first lines) |
| `src/features/auth/`, `app/api/proxy/` | the starter's sign-in and proxy |
| `app/api/clinic-config/` | the ids the pages need, from `.env.local` (no secrets) |
| `setup/` | the Norbix definition and the setup, seed and reset scripts |
| `scripts/story.mjs`, `scripts/shot.mjs` | the video's story in a headless browser, and single screenshots |

The starter's own guide (theming, deployment, social sign-in) is in
[docs/starter/](starter/README.md).
