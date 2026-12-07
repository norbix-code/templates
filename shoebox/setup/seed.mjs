// npm run seed: the demo data of Shoebox.
//
//   npm run seed                    Mia's clients list (setup/demo/clients.json), no logins
//   npm run seed -- --users         also the test people: Mia (role Accountant) and the
//                                   clients Marcus, Tom and Sarah, with the passwords
//                                   from demo-logins.local. Ask the person first.
//   npm run seed -- --files         then the demo piles are sent through the app (needs
//                                   `npm run dev` and an AI model: 16 model calls)
//   npm run seed -- --demo-users    the hosted live demo's two shared logins
//                                   (demo-viewer, demo-manager); their emails and
//                                   passwords go only to demo-deploy.env.local
//   add --dry-run to see what it would do
//
// Safe to run again: a login or a client row that exists (same email) is kept.
// After the first --users run, run `npm run setup -- --only workflows`: the
// workflows need Mia's user id.

import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  ROOT,
  SETUP,
  firstId,
  itemsOf,
  loadIds,
  norbix,
  saveIds,
  setIn,
  settings,
} from './lib/norbix.mjs';

const args = process.argv.slice(2);
const DRY = args.includes('--dry-run');
const USERS = args.includes('--users');
const FILES = args.includes('--files');
const DEMO_USERS = args.includes('--demo-users');

const ids = loadIds();
const people = JSON.parse(
  readFileSync(path.join(SETUP, 'demo/clients.json'), 'utf8'),
);
const keep = (key, value) => {
  setIn(ids, key, value);
  if (!DRY) saveIds(ids);
};

function need(key) {
  if (!settings[key]) {
    console.error(
      `${key} is missing: copy demo-logins.example to demo-logins.local and fill it in.`,
    );
    process.exit(2);
  }
  return settings[key];
}

const users = itemsOf(norbix('users', 'list', '--page-size', '200'));
const userId = (email) =>
  users.find(
    (u) => (u.email ?? u.userName ?? '').toLowerCase() === email.toLowerCase(),
  )?.id;

/** A login made on the admin route: sign-up is invite-only, and it sets exactly these roles. */
function register(email, password, name, company, role) {
  const found = userId(email);
  if (found) {
    console.log(`  same: login ${email}`);
    return found;
  }
  const [first, last] = name.split(' ');
  console.log(
    `  ${DRY ? 'would make' : 'make'}: login ${email}${role ? ` (${role})` : ''}`,
  );
  if (DRY) return undefined;
  const command = [
    'users',
    'register',
    '--email',
    email,
    '--password',
    password,
    '--first-name',
    first,
    '--last-name',
    last,
    '--name',
    name,
    '--with-permissions',
    '--role',
    ['Authenticated', role].filter(Boolean).join(','),
  ];
  if (company) command.push('--company', company);
  return firstId(norbix(...command), 'usr_');
}

const logins = {};
if (USERS) {
  console.log('▸ test people');
  const mia = register(
    need('MIA_EMAIL'),
    need('MIA_PASSWORD'),
    'Mia Hoffman',
    '',
    'Accountant',
  );
  if (mia) {
    keep('miaUserId', mia);
    keep('miaEmail', settings.MIA_EMAIL);
  }
  for (const p of people.filter((p) => p.login)) {
    logins[p.email] = register(
      p.email,
      need('CLIENT_PASSWORD'),
      p.name,
      p.company,
    );
    if (logins[p.email]) keep(`clients.${p.key}`, logins[p.email]);
  }
} else {
  for (const p of people) logins[p.email] = userId(p.email);
  console.log('▸ no test people (add --users after the person agreed)');
}

console.log("▸ Mia's clients list");
const rows = new Map(
  itemsOf(norbix('db', 'find', 'office_clients', '--page-size', '100')).map(
    (r) => [r.email, r],
  ),
);
for (const p of people) {
  const found = rows.get(p.email);
  if (found) {
    // A row made before its login (plain `npm run seed`): link it now, the
    // workflows find the client by this field.
    if (!found.login && logins[p.email]) {
      console.log(
        `  ${DRY ? 'would link' : 'link'}: ${p.company} to its login`,
      );
      if (!DRY)
        norbix(
          'db',
          'update',
          'office_clients',
          '--id',
          found._id,
          '-u',
          JSON.stringify({ login: logins[p.email] }),
          '--yes',
        );
    } else console.log(`  same: ${p.company}`);
    continue;
  }
  const row = Object.fromEntries(
    [
      'name',
      'first_name',
      'company',
      'email',
      'phone',
      'stage',
      'service',
      'notes',
    ]
      .filter((k) => k in p)
      .map((k) => [k, p[k]]),
  );
  row.login = logins[p.email] ?? null;
  console.log(`  ${DRY ? 'would add' : 'add'}: ${p.company}`);
  if (!DRY)
    norbix('db', 'insert', 'office_clients', '--doc', JSON.stringify(row));
}

// ── the hosted live demo's logins ───────────────────────────────────────────

const DEPLOY = path.join(ROOT, 'demo-deploy.env.local');

function readDeploy() {
  if (!existsSync(DEPLOY)) return {};
  return Object.fromEntries(
    readFileSync(DEPLOY, 'utf8')
      .split('\n')
      .filter((l) => l.includes('=') && !l.startsWith('#'))
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
  );
}

/**
 * A password nobody can guess: hex, then a symbol, a capital and a digit.
 * No `#`, `$`, quotes or spaces: env loaders (Node's --env-file, many hosts)
 * read `#` as the start of a comment and cut the value there.
 */
const password = () => `${randomBytes(15).toString('hex')}!Q7`;

/**
 * The two shared logins, made when missing. Their emails are random: Norbix
 * locks a login after 5 wrong passwords, and a public email would let anyone
 * lock the shared login. They get only their demo role, not the default
 * "Authenticated" (whose own-data rights would let a visitor upload or change
 * the login's profile). Emails and passwords go only to demo-deploy.env.local.
 */
function demoUsers() {
  console.log('▸ live demo logins: demo-viewer and demo-manager');
  const saved = readDeploy();
  const add = {};
  for (const [key, role, first] of [
    ['DEMO_VIEWER', 'demo-viewer', 'Visitor'],
    ['DEMO_MANAGER', 'demo-manager', 'Manager'],
  ]) {
    const email = saved[`${key}_EMAIL`];
    if (email && userId(email) && saved[`${key}_PASSWORD`]) {
      console.log(`  same: the ${role} login`);
      continue;
    }
    const newEmail = `${role}-${randomBytes(6).toString('hex')}@shoebox.example.com`;
    const pass = password();
    console.log(`  ${DRY ? 'would make' : 'make'}: the ${role} login`);
    if (DRY) continue;
    norbix(
      'users',
      'register',
      '--email',
      newEmail,
      '--password',
      pass,
      '--first-name',
      first,
      '--last-name',
      'Demo',
      '--name',
      `${first} (demo)`,
      '--with-permissions',
      '--skip-default-role',
      '--role',
      role,
    );
    add[`${key}_EMAIL`] = newEmail;
    add[`${key}_PASSWORD`] = pass;
  }
  // The rest of the server's settings: the ids from your env file and the
  // demo switches. A value already in the file is kept.
  const base = {
    PROJECT_ID: settings.PROJECT_ID,
    NORBIX_REGION: settings.NORBIX_REGION,
    API_KEY: settings.API_KEY,
    FILES_INTEGRATION_ID: settings.FILES_INTEGRATION_ID,
    INBOX_WORKFLOW_ID: settings.INBOX_WORKFLOW_ID,
    ACCOUNTANT_ROLE_ID: settings.ACCOUNTANT_ROLE_ID,
    DEMO_VIEWER_ROLE_ID: settings.DEMO_VIEWER_ROLE_ID,
    DEMO_MANAGER_ROLE_ID: settings.DEMO_MANAGER_ROLE_ID,
    APP_URL: 'https://shoebox.norbix.io',
    DEMO_MODE: 'true',
    DEMO_ALLOW_SIGN_UP: 'false',
    DEMO_AI_STEPS_PER_DAY: '10',
    DEMO_MAX_FILES_PER_USER: '20',
    DEMO_MAX_FILE_MB: '5',
  };
  for (const [k, v] of Object.entries(base))
    if (v && !saved[k] && !(k in add)) add[k] = v;
  if (DRY || !Object.keys(add).length) return;
  const kept = Object.entries(saved).filter(([k]) => !(k in add));
  writeFileSync(
    DEPLOY,
    [...kept, ...Object.entries(add)].map(([k, v]) => `${k}=${v}`).join('\n') +
      '\n',
    { mode: 0o600 },
  );
  console.log('  → written to demo-deploy.env.local (not shown)');
}

if (DEMO_USERS) demoUsers();

if (USERS && !ids.workflows?.invoiceInbox)
  console.log(
    '\nNext: npm run setup -- --only workflows,scheduler (the workflows need Mia)',
  );

if (FILES) {
  console.log('\n▸ demo piles through the app (AI model calls)');
  const r = spawnSync(
    'node',
    [
      path.join(SETUP, 'reset.mjs'),
      'all',
      '--refill',
      ...(DRY ? ['--dry-run'] : []),
    ],
    { stdio: 'inherit' },
  );
  process.exit(r.status ?? 1);
}
