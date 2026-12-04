# How to use Pawbook

For the clinic team. Sign in at <http://localhost:3212> (or wherever Pawbook
runs) with your clinic login. Reception (Emma) sees **Week**, **Owners** and
**Offers**; a vet sees **Week** and **Owners**.

## The week

The home page: how many visits today, the vaccines due in the coming days,
the pets that have their birthday today, and every visit of the next seven
days. Click a visit to open the pet.

![The week](../screenshots/story-1-week.png)

On a phone the menu moves to the top:

![The week on a phone](../screenshots/emma-phone-week.png)

## Owners and their pets

**Owners** lists every owner with their pets and their answer to offers.
Search by owner, pet or town. Reception adds an owner with **New owner**:
name, email, mobile, town, and whether they say yes to offers.

![Owners](../screenshots/story-2a-owners.png)

An owner's page: contact details, **Messages** (their answer to offers;
reminders always go), and their pets with the next vaccine and visit.

![An owner with two pets](../screenshots/story-2-owner-two-pets.png)

## A pet's whole story

Open a pet: weight (and its line over the visits), allergies, what it needs
care for, the next vaccine and visit, the birthday, the last three visits with
the vet's notes (**Show all** for the rest), and its records.

![Bella before the visit](../screenshots/story-3-bella-before.png)

## After a visit (vets)

When a pet has a visit today, its page shows it at the top. Write the note,
the weight, tick what was given, and book the next visit (**In 2 weeks**,
**1 month**, **6 months**, or pick a day). **Save the note and book**.

- The visit is done, the next one is booked; the owner gets a text the day before.
- When you gave a vaccine, the next one is due again after its interval
  (12 months for DHPP), and the owner gets a text 7 days before.

![The vet's note](../screenshots/story-4a-vet-note.png)
![After the visit](../screenshots/story-4b-after-visit.png)

**Add a file** under Records stores a lab result, an X-ray or a certificate
with the pet (up to 10 MB). Click it to open it.

![Records](../screenshots/story-5-records.png)

## Offers (reception)

**Offers**: pick a product. Pawbook shows the pets that need it, their owners,
and how many said yes. **Send** sends one text; Norbix leaves out every owner
who said no. **Texts sent** shows Norbix's own counts: sent, and said no.

![An offer](../screenshots/story-6a-offer.png)
![The offer sent](../screenshots/story-6b-offer-sent.png)

An owner who said no:

![Offers: no](../screenshots/story-7-owner-said-no.png)

## What runs on its own

Every day, in Norbix (times in UTC):

| When | What |
| --- | --- |
| 07:00 | a birthday card by email to the owner of every pet born on this day |
| 08:00 | a text to the owner of every pet whose vaccine is due in 7 days |
| 16:00 | a text to the owner of every pet booked for tomorrow, with the time |

The birthday card, as Norbix Cloud shows the sent email:

![The birthday card](../screenshots/cloud-4-birthday-email.jpg)

## In Norbix Cloud

The same things seen from Norbix (Cloud → the project):

| Where | What you see |
| --- | --- |
| Tasks | the three daily tasks ![Scheduler](../screenshots/cloud-1-scheduler.jpg) |
| Sms → Campaigns | every text, one campaign each ![SMS campaigns](../screenshots/cloud-2-sms-campaigns.jpg) |
| a campaign → its batch → the message | the text as sent ![Vaccine text](../screenshots/cloud-3-vaccine-sms.jpg) |
| the offer's campaign | sent and blocked by the owners' preferences ![Offer](../screenshots/cloud-5a-offer-campaign.jpg) ![Offer results](../screenshots/cloud-5b-offer-results.jpg) |
