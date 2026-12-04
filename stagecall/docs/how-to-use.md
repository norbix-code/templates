# How to use Stagecall

Stagecall runs one developer conference: **Northsea DevDays 2027**, two days,
four rooms, 400 seats (all made up; change it in
`src/features/conference/event.ts`). Three kinds of people use it, each with
their own menu:

| Who | Role | Menu |
| --- | --- | --- |
| Noor and her volunteers | Organiser | Overview, Talks, Schedule, Speakers, Tickets, Venue map |
| A speaker | Speaker | Your talks, Schedule, Venue map |
| An attendee | Attendee | Your ticket, Schedule, Venue map |

Anyone can **Create account** on the sign-in page and becomes an attendee.
Speakers are invited by an organiser.

![Sign-in](images/sign-in.png)

## As an organiser

### See where things stand

**Overview** shows the proposals waiting for you, the speakers, how many slots
are filled and how many tickets are sold. A yellow tile means something waits.

![Overview](images/overview.png)

### Review a proposal

1. **Talks**: the proposals in review are on top, with a yellow ring.
2. **Review** on a proposal: write a line for the speaker if you like.
3. **Accept** or **Decline**. The speaker gets an email by name, with your
   line in it ("Your talk is in" or "About your proposal").

![Review](images/review.png)

![The acceptance email](images/email-accepted.png)

### Build the schedule

1. **Schedule**: one grid per day, a column per room, a row per time.
2. An accepted talk without a slot is listed in the blue bar on top: click it,
   pick a free time and room, **Place**.
3. Click a talk in the grid to **move** it to another free slot. The speaker
   gets an email with the new day, time and room, and where it was before.

![Schedule](images/schedule.png)

![Move a talk](images/move-dialog.png)

![The email to the speaker](images/email-moved.png)

### Invite a speaker

**Speakers → Invite a speaker**: name, email, company, **Send invitation**.
Norbix makes their login (role Speaker); they set a password from the
invitation email and send their talk themselves. (The invitation email must be
switched on once in Norbix Cloud; see the README.)

### Tickets and the volunteers' chat

**Tickets** shows seats sold, money in and every ticket. Each paid ticket also
goes to the volunteers' chat (a webhook): "🎟️ New ticket: … Seats sold: 48 / 400".

![Tickets](images/tickets.png)

### The venue map

**Venue map**: click a room to see what is on there, both days.

![Venue map](images/venue-map.png)

## As a speaker

1. Sign in from the invitation (or with the test login).
2. **Your talks**: fill in the proposal (title, what it is about, track,
   level, a few lines about you) and add your slides (PDF, PowerPoint or
   Keynote, up to 25 MB). **Send the proposal**.
3. It shows **In review** right away. You get an email when the organisers
   decide, and another one when your talk gets (or changes) its time and room.
4. **New slides** replaces them at any time.

![Proposal form](images/proposal-form.png)

![Sent, in review](images/proposal-sent.png)

## As an attendee

1. **Your ticket**: check your name for the badge, **Buy and pay by card**
   (Stripe, test mode; without it the ticket is reserved).
2. **Schedule**: ★ the talks you want to see.
3. **Your ticket** shows your room plan in time order and warns when two talks
   clash. The day before the conference you get it by email.

![Room plan](images/room-plan.png)

![The room plan email](images/email-room-plan.png)
