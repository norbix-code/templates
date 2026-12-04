// npm run seed: the demo data of Shoebox.
//
//   npm run seed                    Mia's clients list (setup/demo/clients.json), no logins
//   npm run seed -- --users         also the test people: Mia (role Accountant) and the
//                                   clients Marcus, Tom and Sarah, with the passwords
//                                   from demo-logins.local. Ask the person first.
//   npm run seed -- --files         then the demo piles are sent through the app (needs
//                                   `npm run dev` and an AI model: 16 model calls)
//   add --dry-run to see what it would do
//
// Safe to run again: a login or a client row that exists (same email) is kept.
// After the first --users run, run `npm run setup -- --only workflows`: the
// workflows need Mia's user id.

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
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
