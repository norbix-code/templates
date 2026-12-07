# How Benchwise works

Benchwise is a Next.js app on top of one Norbix project. The app has no
database, user table, file store, scheduler or email sender of its own: each of
those is a Norbix module. Everything Norbix holds is described as files in
[`setup/norbix/`](../setup/norbix) and applied with `npm run setup`.

## Need → Norbix module

| Need | Norbix module | In Benchwise |
| --- | --- | --- |
| Sign-in, sessions, roles | Membership | Hannah (role HR), the project leads (role Project lead); candidates never sign in |
| Data | Database | collections `projects`, `candidates`, `applications`, `interviews` |
| Who may read / write what | Membership policies | five roles, `setup/norbix/roles/` |
| The CV files | Files | an S3 bucket in your cloud account, connected keyless |
| "Every CV starts a process" | Workflows (Code) | **CV triage**: starts on every new application |
| Reading the CV | the workflow's AI step (`ai.invoke`) | the project's AI model integration; the answer is checked against a JSON schema |
| Waiting for a person | the workflow's approval wait | the lead's one-click Confirm / Not this candidate |
| Emails | Email templates + the workflows' email steps | thank-you, proposal, invitation, reminder |
| Something every hour | Scheduler | **Interview reminders** |
| Asking your own AI about the data | Norbix MCP endpoint | a read-only role "AI viewer" |

## The data

```
projects  ← a lead describes it (name, client, skills, start date, people, lead)
   ▲ best_project
applications  ← one per CV: candidate_name, candidate_email, cv (file), status,
   │            AI fields (summary, skills, best_fit, fit_reasons, missing, other_fits),
   │            hr_decision (a person's only)
   ▼ application
interviews  ← proposed by the workflow, confirmed by the lead: starts_at, status, reminder_sent
candidates  ← one per email address (name, email, phone, city, country)
```

`status` of an application is set by the workflow and never means hired or
rejected: received → reading → summarised → interview proposed → interview
confirmed (or read failed). `hr_decision` (open, shortlisted, keep on file, not
now) is set only by Hannah.

## One CV, step by step

1. **Careers page** (`/careers`, public). The browser sends the form and the
   file to the app's own server route `app/api/careers`. It runs as the service
   user "Benchwise server": stores the CV in Norbix Files, finds or adds the
   candidate, adds the application with status `received`.
2. **Trigger.** A new application with a CV starts the workflow **CV triage**
   (`setup/norbix/workflows/cv-triage.yaml`), which runs as the service user
   "Triage automation".
3. **Thank-you** email to the candidate, at once.
4. **Upcoming projects** are read (stage upcoming or signed).
5. **AI step.** The CV and the projects go to the model with a prompt that
   asks for a summary and a fit per project, judged only on skills and
   experience. The answer must match a JSON schema; the step asks once more if
   it does not.
6. **Triage rules** (`workflows/code/triage.cs`): the project the model named
   must be one it was given; one line per project; a proposed time.
7. The summary is written on the application.
8. **Strong fit for a project with a lead?** Then an interview row is added
   (`proposed`) and the run **waits** for that lead (5 days). The lead gets an
   email with one-click links; or answers in Benchwise → Interviews.
9. **Confirmed:** interview `confirmed`, invitation email to the candidate.
   **Not this candidate / no answer:** back to Hannah's list, nobody is told no.
10. **Every hour** the Scheduler starts **Interview reminders**: confirmed
    interviews in the next 24 hours without a reminder get one (workflow
    **Interview reminder**), then `reminder_sent`.

## Who sees what

| Who | Reads | Writes |
| --- | --- | --- |
| Hannah (HR) | everything, CV files | her decision and note, projects |
| A project lead | all projects; **only the candidates matched to their own projects** | their own projects; their answer to a proposal |
| Triage automation | applications, projects, CV files, the model | applications, interviews, emails |
| Benchwise server | what the careers form and the lead view need | candidates, applications, CV files |
| AI viewer (Hannah's AI tool) | the four collections | nothing |

Norbix policies grant a whole collection or a user's own records. "The
candidates matched to my projects" is neither, so the lead's list comes from
the app's server route `app/api/lead/candidates`: it checks the lead's own
token with Norbix and returns only their projects' matches.

## The app

| Folder | What |
| --- | --- |
| `src/features/benchwise/` | the pages (Careers, Candidates, Projects, Interviews), the records' types, every sentence (`text.ts`), the Norbix calls (`api.ts`, `hooks.ts`) |
| `app/api/careers`, `app/api/lead/candidates`, `app/api/benchwise-config` | the server routes |
| the rest of `src/` and `app/` | the Norbix admin starter: sign-in, session, the proxy to Norbix |

The browser talks to Norbix only through the SDK (`@norbix.ai/ts`,
`@norbix.ai/react-redux`) and the app's same-origin proxy.

## The live demo

With `DEMO_MODE=true` (only the hosted demo), two shared logins with the roles
`demo-viewer` and `demo-manager` see Hannah's pages; the careers page sends
only made-up sample CVs, under a daily limit of AI steps; a nightly reset puts
the shared data back without any AI step. Everything about it:
[demo-mode.md](demo-mode.md).
