/* eslint-disable no-console -- a command-line script: it prints what it does */
// npm run reset -- --demo — the live demo's nightly reset, through the SDK.
//
// Brings the shared demo back to its starting state: the four upcoming
// projects, the 30 made-up candidates with their CVs, and what the CV triage
// wrote for them (demo-files/demo-state.json, made by npm run demo:snapshot).
// No AI step runs: the summaries are restored, so a night costs no model call.
//
// It runs as the "Demo reset" service user (setup/norbix/roles/demo-reset.json)
// with its own project key: NORBIX_API_KEY, or DEMO_RESET_API_KEY. Everything
// else comes from the environment (the reset job has no .env.local):
// PROJECT_ID, FILES_INTEGRATION_ID, TRIAGE_WORKFLOW_ID (optional),
// LEAD_*_EMAIL or the leads' names to find the project leads.
//
// Benchwise has no visitor-owned records yet (sign-up is off), so everything
// in the four collections is shared demo data and is replaced.

import { readFileSync } from 'node:fs';
import { Norbix } from '@norbix.ai/ts';

const DAY = 86400;

/** One run of the demo reset. `env` is the process environment (+ local files). */
export async function demoReset(env, dry = false) {
  const apiKey = env.NORBIX_API_KEY || env.DEMO_RESET_API_KEY;
  for (const [k, v] of Object.entries({
    PROJECT_ID: env.PROJECT_ID,
    'NORBIX_API_KEY (or DEMO_RESET_API_KEY)': apiKey,
    FILES_INTEGRATION_ID: env.FILES_INTEGRATION_ID,
  })) {
    if (!v) throw new Error(`${k} is not set`);
  }
  const norbix = new Norbix({ projectId: env.PROJECT_ID, apiKey });
  const db = norbix.api.database;
  const files = norbix.api.files;
  const FILES = env.FILES_INTEGRATION_ID;
  const seed = JSON.parse(readFileSync('demo-files/seed.json', 'utf8'));
  const state = JSON.parse(readFileSync('demo-files/demo-state.json', 'utf8'));
  const say = (line) => console.log(`${dry ? 'would ' : ''}${line}`);
  const find = async (collectionName) =>
    (await db.find({ collectionName, pageSize: 500 })).list?.items ?? [];

  // 1. Runs that still wait for a lead would write to records that are gone.
  if (env.TRIAGE_WORKFLOW_ID) {
    const waiting =
      (
        await norbix.api.code.getCodeWorkflowWaitingRuns({
          workflowId: env.TRIAGE_WORKFLOW_ID,
          pageSize: 100,
        })
      ).list?.items ?? [];
    say(`cancel ${waiting.length} triage run(s) waiting for a lead`);
    for (const run of dry ? [] : waiting) {
      await norbix.api.code.cancelCodeWorkflowRun({
        runId: run.runId,
        reason: 'demo reset',
      });
    }
  }

  // 2. Away with the shared rows and the CV files behind them.
  const apps = await find('applications');
  say(`delete ${apps.length} application(s) and their CV files`);
  if (!dry) {
    for (const a of apps) {
      for (const id of a.cv ?? []) {
        try {
          const f = await files.getFileById({ filesIntegrationId: FILES, id });
          const path = f.file?.path;
          if (path)
            await files.deleteFileApi({ filesIntegrationId: FILES, path });
        } catch {
          /* already gone */
        }
      }
    }
  }
  for (const c of ['interviews', 'applications', 'candidates', 'projects']) {
    say(`empty ${c}`);
    if (!dry)
      await db.deleteMany({
        collectionName: c,
        filter: '{}',
        allRecords: true,
      });
  }

  // 3. The projects, each with its lead (found by email or name).
  const users =
    (await norbix.api.membership.getUsers({ pageSize: 200 })).list?.items ?? [];
  const LEADS = {
    joost: ['joost.bakker@example.com', 'Joost Bakker'],
    priya: ['priya.raman@example.com', 'Priya Raman'],
    michael: ['michael.turner@example.com', 'Michael Turner'],
  };
  const leadOf = (key) => {
    const [email, name] = LEADS[key] ?? [];
    return users.find(
      (u) =>
        (u.generalInfo?.primaryEmail ?? '').toLowerCase() === email ||
        u.generalInfo?.displayName === name,
    )?.id;
  };
  const projectId = {};
  for (const p of seed.projects) {
    const lead = leadOf(p.lead);
    say(`add project ${p.name}${lead ? '' : ' (no lead login found)'}`);
    if (dry) continue;
    const added = await db.insertOne({
      collectionName: 'projects',
      document: JSON.stringify({
        name: p.name,
        client: p.client,
        summary: p.summary,
        skills: p.skills,
        start_date: Math.floor(Date.parse(`${p.start}T12:00:00Z`) / 1000),
        duration_weeks: p.weeks,
        people_needed: p.people,
        stage: p.stage,
        ...(lead ? { lead } : {}),
      }),
    });
    projectId[p.name] = added.id;
  }

  // 4. The candidates, their CVs and the triage's answers (no AI step: an
  //    application inserted as "summarised" does not start the workflow).
  const now = Math.floor(Date.now() / 1000);
  const appId = {};
  const nameOf = {};
  for (const c of seed.candidates) {
    const s = state.applications.find((a) => a.email === c.email);
    if (!s) continue;
    say(`add ${c.name}: CV, candidate, application (${s.best_fit} fit)`);
    if (dry) continue;
    const fileId = await upload(files, FILES, c.file);
    const cand = await db.insertOne({
      collectionName: 'candidates',
      document: JSON.stringify({
        full_name: c.name,
        email: c.email,
        phone: c.phone,
        city: c.city,
        country: c.country,
        keep_cv_months: 12,
      }),
    });
    const app = await db.insertOne({
      collectionName: 'applications',
      document: JSON.stringify({
        candidate: cand.id,
        candidate_name: c.name,
        candidate_email: c.email,
        cv: [fileId],
        cv_file_name: c.file,
        ...(c.note ? { message: c.note } : {}),
        received_at: now - s.received_days_ago * DAY,
        keep_cv: true,
        status: s.status,
        hr_decision: s.hr_decision,
        summary: s.summary,
        years_experience: s.years_experience,
        skills: s.skills ?? [],
        best_project: s.best_project ? projectId[s.best_project] : null,
        best_fit: s.best_fit,
        fit_reasons: s.fit_reasons,
        missing: s.missing,
        other_fits: s.other_fits,
      }),
    });
    appId[c.email] = app.id;
    nameOf[c.email] = c.name;
  }

  // 5. The interviews, at a fresh time: the second working day from now,
  //    10:00 Amsterdam time, as the triage proposes them.
  const slot = nextSlot(new Date());
  for (const i of state.interviews) {
    say(`add interview ${i.email} (${i.status})`);
    if (dry) continue;
    const p = seed.projects.find((x) => x.name === i.project);
    await db.insertOne({
      collectionName: 'interviews',
      document: JSON.stringify({
        application: appId[i.email],
        project: projectId[i.project],
        candidate_name: nameOf[i.email],
        candidate_email: i.email,
        project_name: i.project,
        ...(p && leadOf(p.lead) ? { lead: leadOf(p.lead) } : {}),
        starts_at: slot.seconds,
        starts_text: slot.text,
        status: i.status,
        reminder_sent: false,
      }),
    });
  }
}

/** The second working day from `day`, 09:00 UTC (10:00 Amsterdam in winter). */
export function nextSlot(day) {
  const d = new Date(
    Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() + 2, 9),
  );
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6)
    d.setUTCDate(d.getUTCDate() + 1);
  const text = `${d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}, 10:00 to 10:45 (Amsterdam time)`;
  return { seconds: Math.floor(d.getTime() / 1000), text };
}

/** Stores one demo CV in Norbix Files and answers its id. */
async function upload(files, filesIntegrationId, name) {
  const bytes = readFileSync(`demo-files/cvs/${name}`);
  const safe = name.replace(/[^A-Za-z0-9._-]+/g, '-');
  const path = `cvs/demo/${Date.now()}-${safe}`;
  const contentType = 'application/pdf';
  const { url } = await files.requestUploadUrl({
    filesIntegrationId,
    path,
    contentType,
  });
  const put = await fetch(url, {
    method: 'PUT',
    body: bytes,
    headers: { 'Content-Type': contentType },
  });
  if (!put.ok) throw new Error(`upload of ${name} failed (${put.status})`);
  await files.commitUpload({
    filesIntegrationId,
    path,
    contentType,
    sizeBytes: bytes.length,
    fileName: name,
  });
  const used = await files.useFile({ filesIntegrationId, path });
  if (!used.id) throw new Error(`${name}: the stored file has no id`);
  return used.id;
}
