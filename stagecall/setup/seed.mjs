// npm run seed: the demo conference.
//
//   npm run seed                 the demo data (rooms, slots, speakers, talks,
//                                tickets) into empty collections
//   npm run seed -- --users      the test logins: Noor (Organiser), Priya, Daan,
//                                Marcus (Speakers), Emily (Attendee). ONLY after
//                                the user agreed: an AI tool asks first.
//   add --dry-run to see what would happen
//
// --users reads the emails and passwords from demo-logins.local (copy
// demo-logins.example; the user chooses the passwords), makes the logins that
// do not exist yet, and writes their ids back into demo-logins.local. Noor's
// id goes to setup/ids.local.json: the workflow "Proposal review" waits for
// her. Then: `npm run setup -- --only workflows` and `npm run reset`.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import {
  ROOT,
  cliFlags,
  itemsOf,
  loadIds,
  norbix,
  saveIds,
  settings,
} from './lib/norbix.mjs';
import { COLLECTIONS, count, loadDemo } from './demo/load.mjs';

const argv = process.argv.slice(2);
const dry = argv.includes('--dry-run');

// [key, first name, last name, role]
const PEOPLE = [
  ['NOOR', 'Noor', 'Bakker', 'Organiser'],
  ['PRIYA', 'Priya', 'Raman', 'Speaker'],
  ['DAAN', 'Daan', 'de Vries', 'Speaker'],
  ['MARCUS', 'Marcus', 'Bell', 'Speaker'],
  ['EMILY', 'Emily', 'Clarke', 'Attendee'],
];

function users() {
  const file = path.join(ROOT, 'demo-logins.local');
  if (!existsSync(file)) {
    console.error(
      'demo-logins.local is missing: copy demo-logins.example and let the user choose the passwords.',
    );
    process.exit(2);
  }
  const existing = itemsOf(norbix('users', 'list', '--page-size', '200'));
  const lines = readFileSync(file, 'utf8').split('\n');
  const setLine = (key, value) => {
    const i = lines.findIndex((l) => l.startsWith(`${key}=`));
    if (i >= 0) lines[i] = `${key}=${value}`;
    else lines.push(`${key}=${value}`);
  };
  for (const [key, first, last, role] of PEOPLE) {
    const email = settings[`${key}_EMAIL`];
    const password = settings[`${key}_PASSWORD`];
    if (!email || !password) {
      console.log(
        `  skipped ${first}: no ${key}_EMAIL / ${key}_PASSWORD in demo-logins.local`,
      );
      continue;
    }
    let id = existing.find(
      (u) => (u.email ?? '').toLowerCase() === email.toLowerCase(),
    )?.id;
    if (id) console.log(`  same: ${first} ${last} (${role})`);
    else if (dry)
      console.log(
        `  would make ${first} ${last} <${email}> (${role} + Authenticated)`,
      );
    else {
      // The password goes in through the environment, never on the command line.
      const run = spawnSync(
        'norbix',
        [
          'users',
          'register',
          '--email',
          email,
          '--first-name',
          first,
          '--last-name',
          last,
          '--name',
          `${first} ${last}`,
          '--role',
          role,
          '--role',
          'Authenticated',
          '--skip-default-role',
          ...cliFlags(),
          '--json',
        ],
        {
          encoding: 'utf8',
          env: { ...process.env, NORBIX_USER_PASSWORD: password },
        },
      );
      const answer = JSON.parse(run.stdout || '{}');
      if (answer.error) throw new Error(`${first}: ${answer.error.message}`);
      id = answer.id ?? answer.userId;
      console.log(`  change: ${first} ${last} (${role})`);
    }
    if (id) setLine(`${key}_USER_ID`, id);
    if (id && key === 'NOOR' && !dry) {
      const ids = loadIds();
      ids.organiserUserId = id;
      saveIds(ids);
    }
  }
  if (!dry) writeFileSync(file, lines.join('\n'));
  console.log(
    '\nNext: `npm run setup -- --only workflows` (Proposal review waits for Noor), then `npm run reset` (links the speakers to their logins).',
  );
}

if (argv.includes('--users')) users();
else {
  const filled = COLLECTIONS.filter((c) => count(c) > 0);
  if (filled.length) {
    console.log(
      `The collections already hold records (${filled.join(', ')}). To start over: npm run reset.`,
    );
  } else {
    const done = loadDemo({ dry });
    console.log(dry ? 'Dry run: nothing changed.' : `Done: ${done}.`);
  }
}
