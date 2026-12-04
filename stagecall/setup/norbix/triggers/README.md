# Triggers

Stagecall has no stand-alone triggers. Every event it reacts to is the
`trigger:` block of a workflow in `../workflows/`, and publishing the workflow
writes the matching trigger:

| Event | Workflow |
| --- | --- |
| a talk is added with status "submitted" | Proposal review |
| an accepted talk's slot changes | Talk moved |
| a ticket becomes "paid" | Ticket sold |
| a Stripe webhook reaches Norbix | Ticket paid (only with `--with-payments`) |

The day-before email is a Scheduler task (`../scheduler/room-plans.json`), not a trigger.
