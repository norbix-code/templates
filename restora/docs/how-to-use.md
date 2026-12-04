# How to use Restora

For Ray (the workshop owner) and his mechanics. The test logins are in
`demo-logins.local` (made only if you agreed to test users).

## Ray: sign in and read the board

![Sign in](../screenshots/01-sign-in.png)

Sign in at the app's address (<http://localhost:3213> on your computer).

![The board](../screenshots/02-board.png)

- On top: the car and how much of it is done.
- The counters: **Done**, **In progress**, **Waiting for a part**, **AI
  searching**, **Offers to decide**, **To do**.
- The chips filter the board: everyone, one mechanic (their open cards), or
  the AI cards.
- One column per part group, one card per job. A mechanic's card shows their
  initials; an AI card shows **✦ AI** and the part it looks for.

![The same board some weeks later](../screenshots/08-board-halfway.png)

## Ray: give a card to someone

Click a card. **Who does it** lists your mechanics and **AI: find this part
online**.

- A mechanic: the card moves to their phone (their list asks again every 20
  seconds). Only they and you see it.
- The AI: the card becomes a parts search.

## Ray: let the AI find a part

![An AI card](../screenshots/03-ai-card.png)

1. Open an AI card, for example **Find a front grille for this model**.
2. Check the part in plain words ("front grille"). The search adds the car.
3. Press **Find offers**. The card says **AI is searching**.

![Searching](../screenshots/05a-ai-card-searching.png)

4. About a minute later: up to three offers, best first, each with the shop,
   a link to the product page, the price as the page shows it, the condition
   and one sentence on why; on top, a short comparison.

![Offers](../screenshots/05-ai-card-offers.png)

5. Open the links and decide. **Choose this one** marks your pick on the card.
   **You buy it yourself on the shop's page**: Restora never buys or pays.

![Ray's choice](../screenshots/05b-ray-chooses.png)

6. When it is bought: **Bought: mark done**. **Search again** replaces the
   offers with a new search.

Only offers whose link the search really returned are shown, and a price only
when the search found it on that page ("Price on the shop's page"
otherwise). Prices change; check the page before you buy.

## A mechanic: on the phone

![A mechanic's cards](../screenshots/06-mechanic-phone.png)

Sign in on the phone. You see only your cards, by part group.

![A card open](../screenshots/07-mechanic-card-open.png)

Tap a card: the job's details, buttons to move it (**In progress**,
**Waiting for a part**, **✓ Mark done**) and **Add a photo** (it opens the
camera). Ray sees the photo on the card.

## Start the demo again

```bash
npm run reset
```

the board as it was planned (about 30 seconds, no AI call). `--halfway` gives
the board some weeks later; `--search "front grille"` also starts one search.
