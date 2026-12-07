/* eslint-disable no-console -- a command-line script: it prints what it does */
// npm run demo:snapshot — saves what the CV triage wrote for the 30 demo CVs
// (summaries, fits, interviews) to demo-files/demo-state.json, so the live
// demo's nightly reset can bring it back without 30 AI model calls a night.
//
// Run it once, after `npm run seed -- --cvs` read all 30 CVs. It keeps no ids:
// applications are matched by the candidate's email, projects by name, dates
// as "days before the snapshot" (the reset moves them to "days before now").

import { writeFileSync } from 'node:fs';
import { itemsOf, nbx } from './lib/norbix.mjs';

const DAY = 86400;
const now = Math.floor(Date.now() / 1000);
const all = (collection) =>
  itemsOf(nbx('db', 'find', collection, '--page-size', '200'));

const projects = Object.fromEntries(
  all('projects').map((p) => [p._id, p.name]),
);
const AI = [
  'summary',
  'years_experience',
  'skills',
  'best_fit',
  'fit_reasons',
  'missing',
  'other_fits',
];

const applications = all('applications').map((a) => ({
  email: a.candidate_email,
  status: a.status,
  hr_decision: a.hr_decision ?? 'open',
  received_days_ago: Math.max(
    0,
    Math.round((now - (a.received_at ?? now)) / DAY),
  ),
  best_project: a.best_project ? (projects[a.best_project] ?? null) : null,
  ...Object.fromEntries(AI.map((k) => [k, a[k] ?? null])),
}));

const byApp = Object.fromEntries(
  all('applications').map((a) => [a._id, a.candidate_email]),
);
const interviews = all('interviews').map((i) => ({
  email: byApp[i.application] ?? i.candidate_email,
  project: i.project_name,
  status: i.status,
  starts_in_days: Math.round(((i.starts_at ?? now) - now) / DAY),
  reminder_sent: !!i.reminder_sent,
}));

const state = {
  note: 'What the Benchwise CV triage (its AI step, gpt-6.1-terra) wrote for the 30 made-up demo CVs. Restored by npm run reset -- --demo.',
  taken: new Date().toISOString().slice(0, 10),
  applications,
  interviews,
};
writeFileSync(
  'demo-files/demo-state.json',
  `${JSON.stringify(state, null, 2)}\n`,
);
console.log(
  `demo-files/demo-state.json: ${applications.length} applications, ${interviews.length} interviews`,
);
