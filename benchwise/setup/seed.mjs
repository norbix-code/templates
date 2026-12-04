/* eslint-disable no-console -- a command-line script: it prints what it does */
// npm run seed — demo data, after `npm run setup`.
//
//   npm run seed                       the four upcoming projects (made up), each owned by its lead
//                                      when that lead's login exists
//   npm run seed -- --with-users       ALSO creates the test logins Hannah (HR) and three project leads,
//                                      with one random password, written to demo-logins.local (git-ignored).
//                                      An AI tool runs this only after the user said yes.
//   npm run seed -- --cvs [--only 5] [--skip 1]   ALSO sends the 30 demo CVs through the careers form of the running
//                                      app (`npm run dev` first). One AI model call and one email per CV.
//   add --dry-run to see what would happen
//
// Everyone and everything in the demo data is made up (demo-files/_source/people.py).

import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { itemsOf, nbx, settings } from './lib/norbix.mjs';

const args = process.argv.slice(2);
const DRY = args.includes('--dry-run');
const seed = JSON.parse(readFileSync('demo-files/seed.json', 'utf8'));
const APP = settings.APP_URL || 'http://localhost:3214';

export const TEST_USERS = [
  {
    key: 'HR_EMAIL',
    email: 'hannah.visser@example.com',
    first: 'Hannah',
    last: 'Visser',
    role: 'HR',
    tz: 'Europe/Amsterdam',
  },
  {
    key: 'LEAD_1_EMAIL',
    lead: 'joost',
    email: 'joost.bakker@example.com',
    first: 'Joost',
    last: 'Bakker',
    role: 'Project lead',
    tz: 'Europe/Amsterdam',
  },
  {
    key: 'LEAD_2_EMAIL',
    lead: 'priya',
    email: 'priya.raman@example.com',
    first: 'Priya',
    last: 'Raman',
    role: 'Project lead',
    tz: 'Europe/London',
  },
  {
    key: 'LEAD_3_EMAIL',
    lead: 'michael',
    email: 'michael.turner@example.com',
    first: 'Michael',
    last: 'Turner',
    role: 'Project lead',
    tz: 'America/New_York',
  },
];

function step(what, fn) {
  console.log(`${DRY ? 'would ' : ''}${what}`);
  return DRY ? undefined : fn();
}

/** The test logins: created only with --with-users. */
export function ensureUsers() {
  const logins = itemsOf(nbx('users', 'list'));
  const missing = TEST_USERS.filter(
    (u) =>
      !logins.some(
        (l) => (l.generalInfo?.primaryEmail ?? '').toLowerCase() === u.email,
      ),
  );
  if (!missing.length) return console.log('test logins: all four exist');
  let password = settings.PASSWORD;
  if (!password) password = `Bw-${randomBytes(6).toString('hex')}-Hr`;
  for (const u of missing) {
    step(`create test login ${u.first} ${u.last} (${u.role})`, () =>
      nbx(
        'users',
        'register',
        '--email',
        u.email,
        '--first-name',
        u.first,
        '--last-name',
        u.last,
        '--name',
        `${u.first} ${u.last}`,
        '--role',
        u.role,
        '--time-zone',
        u.tz,
        '--company',
        'Lindeboom Software',
        { NORBIX_USER_PASSWORD: password },
      ),
    );
  }
  step(
    'write the logins and the password to demo-logins.local (git-ignored)',
    () => {
      const lines = [
        '# Benchwise test logins. Git-ignored: never commit. Made-up people; example.com delivers nowhere.',
        `PASSWORD=${password}`,
        ...TEST_USERS.map((u) => `${u.key}=${u.email}`),
      ];
      if (!existsSync('demo-logins.local') || !settings.PASSWORD)
        writeFileSync('demo-logins.local', `${lines.join('\n')}\n`, {
          mode: 0o600,
        });
    },
  );
}

/** The four upcoming projects, each handed to its lead when the lead exists. */
export function seedProjects() {
  const logins = itemsOf(nbx('users', 'list'));
  const idOf = (email) =>
    logins.find(
      (l) => (l.generalInfo?.primaryEmail ?? '').toLowerCase() === email,
    )?.id;
  const have = new Set(
    itemsOf(nbx('db', 'find', 'projects', '--page-size', '100')).map(
      (p) => p.name,
    ),
  );
  for (const p of seed.projects) {
    if (have.has(p.name)) {
      console.log(`project ${p.name}: exists`);
      continue;
    }
    const leadUser = TEST_USERS.find((u) => u.lead === p.lead);
    const lead = leadUser ? idOf(leadUser.email) : undefined;
    step(
      `add project ${p.name}${lead ? ` (lead ${leadUser.first})` : ' (no lead login yet)'}`,
      () => {
        const added = nbx(
          'db',
          'insert',
          'projects',
          '-d',
          JSON.stringify({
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
        );
        // the lead owns the project, so they may change it in the app (policy "update own")
        if (lead && added.id)
          nbx('db', 'change-owner', 'projects', added.id, '-u', lead);
      },
    );
  }
}

/** The demo CVs, through the careers form of the running app, as a candidate sends them. */
export async function sendCvs(only = seed.candidates.length, skip = 0) {
  const list = seed.candidates.slice(skip, skip + only);
  console.log(
    `${DRY ? 'would send' : 'sending'} ${list.length} CV(s) to ${APP}/api/careers (one AI model call each)`,
  );
  for (const c of list) {
    console.log(`  ${c.name} (${c.file})`);
    if (DRY) continue;
    const body = new FormData();
    for (const [k, v] of Object.entries({
      name: c.name,
      email: c.email,
      phone: c.phone,
      city: c.city,
      country: c.country,
      note: c.note ?? '',
      keepCv: 'true',
    }))
      body.set(k, v);
    body.set(
      'cv',
      new Blob([readFileSync(`demo-files/cvs/${c.file}`)], {
        type: 'application/pdf',
      }),
      c.file,
    );
    const res = await fetch(`${APP}/api/careers`, { method: 'POST', body });
    if (!res.ok)
      throw new Error(
        `careers form answered ${res.status}: ${await res.text()}`,
      );
    await new Promise((r) => setTimeout(r, 1500)); // a workflow takes 60 starts a minute
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (args.includes('--with-users')) ensureUsers();
  seedProjects();
  if (args.includes('--cvs')) {
    const at = args.indexOf('--only');
    const from = args.indexOf('--skip');
    await sendCvs(
      at >= 0 ? Number(args[at + 1]) : undefined,
      from >= 0 ? Number(args[from + 1]) : 0,
    );
  }
  console.log(DRY ? 'dry run: nothing changed' : 'done');
}
