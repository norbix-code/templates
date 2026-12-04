# Using Benchwise

Three kinds of people use it: a **candidate** (no login), **Hannah** from HR,
and a **project lead**. `npm run screenshots` (with the app running) makes fresh screenshots of every
screen in `screenshots/`.

## A candidate sends a CV

1. Open `/careers`. It shows the upcoming projects with their skills and start
   dates.
2. Fill in name and email (phone, city, country are optional), drop the CV
   (PDF or Word, up to 5 MB), say whether the CV may be kept for 12 months.
3. **Send my CV.** The page thanks them; a thank-you email follows at once.

![The careers page](images/02-careers-filled.png)

## Hannah reads and decides

1. Sign in. **Candidates** lists every CV, strongest fit first; a CV that is
   still being read shows "Being read" and turns into "Summary ready" within a
   minute.
2. The counters on top: CVs this week, strong fits, interviews waiting for a
   lead, interviews confirmed.
3. Filter by project with the buttons ("Fits best: …").
4. Pick a candidate: the AI summary, the skills, why it fits, what is missing,
   one line per upcoming project, and **Open the CV**.
5. Decide: **Shortlisted**, **Keep on file** or **Not now**, with a note for
   yourself. That is yours alone: the AI never sets it, and the lead does not
   see your note.
6. **Projects** shows each upcoming project with its matched candidates.
   **Interviews** shows what was proposed and confirmed.

![Hannah's candidates, one opened](images/11-hannah-candidate-detail.png)

![The projects with their matches](images/12-hannah-projects.png)

## A project lead

1. Sign in. **Projects** shows every upcoming project; yours have a green
   border and list the candidates the AI matched to them.
2. **Add a project**: name, client, what it is, the skills (comma separated),
   start date, weeks, people needed. Every new CV is read against it from then
   on.
3. A strong match: you get an email "A candidate for …" with the summary and a
   proposed time. **Confirm the interview** opens a Norbix page with one
   **Approve** button; or open **Interviews** in Benchwise and press **Confirm
   the interview** (or **Not this candidate**). Confirming sends the candidate
   the invitation; the day before, they get a reminder.

![A lead's projects](images/20-lead-projects.png)

## Hannah asks her own AI

With her AI tool connected to Norbix with the read-only role "AI viewer"
(README → Use it), Hannah asks for example (the real answer is in
[hannah-asks-her-ai.md](hannah-asks-her-ai.md)):

> Who do we have for the Mobile banking onboarding project? Look in Benchwise:
> the applications with that project as best fit, strongest first, with the
> summary and what is missing.

## What the AI does and does not do

It reads each CV against the upcoming projects and writes a summary and a
suggested fit. It never rejects or chooses anybody: an interview is only
proposed to a person (the lead), and Hannah's decision is hers.
