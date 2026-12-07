// npm run seed: the demo data. Writes Ray's restoration plan
// (setup/plan/plan.json) into the project through the Norbix AI tools, the
// calls an AI tool connected to the project makes through the Norbix MCP
// server:
//
//   insert_record                  the car
//   insert_many_records            the part groups (board columns), then the cards
//   find_records                   to learn the new ids
//   change_record_responsibility   each mechanic's card becomes theirs, so they see it
//
//   npm run seed                          the board (adds a new one; npm run reset empties first)
//   npm run seed -- --demo-users          the live demo's two shared logins (demo-viewer,
//                                         demo-manager): random emails, no default role,
//                                         email and password only in demo-deploy.env.local
//   npm run seed -- --with-test-users     also create the four test logins (Ray and three
//                                         mechanics, example.com addresses) that are missing,
//                                         passwords into demo-logins.local. Ask the user first.
//
// Without the test logins the mechanics' cards are written without a mechanic.
// Every call and its answer goes to setup/plan/tool-calls.local.json (git-ignored).
import crypto from 'node:crypto';
import fs from 'node:fs';
import { inBatches, norbix } from './lib/norbix-cli.mjs';
import { openStore } from './store.mjs';

const plan = JSON.parse(fs.readFileSync('setup/plan/plan.json', 'utf8'));
const log = [];

export const TEST_USERS = [
  {
    name: 'Ray Holloway',
    first: 'Ray',
    last: 'Holloway',
    email: 'ray@restora.example.com',
    role: 'Owner',
    country: 'United Kingdom',
  },
  {
    name: 'Daan de Vries',
    first: 'Daan',
    last: 'de Vries',
    email: 'daan@restora.example.com',
    role: 'Mechanic',
    country: 'Netherlands',
  },
  {
    name: 'Hannah Clarke',
    first: 'Hannah',
    last: 'Clarke',
    email: 'hannah@restora.example.com',
    role: 'Mechanic',
    country: 'United Kingdom',
  },
  {
    name: 'Luis Ortega',
    first: 'Luis',
    last: 'Ortega',
    email: 'luis@restora.example.com',
    role: 'Mechanic',
    country: 'United States',
  },
];

function password() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  return `Rs-${Array.from(crypto.randomBytes(14), (b) => a[b % a.length]).join('')}7!`;
}

/** The test logins that are missing, made with a role and a password (kept in demo-logins.local). */
async function createTestUsers() {
  const users = (await norbix('users', 'list', '--page-size', '100')).list
    .items;
  const roles = (await norbix('users', 'roles')).roles;
  for (const u of TEST_USERS) {
    if (users.some((x) => x.email === u.email || x.userName === u.email)) {
      console.warn(`test login ${u.name} is there`);
      continue;
    }
    const role = roles.find((r) => r.name === u.role);
    if (!role)
      throw new Error(`Role ${u.role} is missing: run npm run setup first.`);
    const pw = password();
    // the CLI reads the password from the environment, not the command line
    process.env.NORBIX_USER_PASSWORD = pw;
    const out = await norbix(
      'users',
      'register',
      '--email',
      u.email,
      '--name',
      u.name,
      '--first-name',
      u.first,
      '--last-name',
      u.last,
      '--country',
      u.country,
      '--role',
      role.viewId,
      '--with-permissions',
      '--skip-default-role',
    );
    delete process.env.NORBIX_USER_PASSWORD;
    const id = JSON.stringify(out).match(/usr_[A-Za-z0-9]+/)?.[0] ?? '';
    fs.appendFileSync(
      'demo-logins.local',
      `${fs.existsSync('demo-logins.local') ? '' : '# Restora test logins: users of your project, not real people. Git-ignored.\n'}${u.name} | ${u.role} | ${u.email} | ${pw} | ${id}\n`,
      { mode: 0o600 },
    );
    console.warn(
      `created test login ${u.name} (${u.role}); password in demo-logins.local`,
    );
  }
}

/**
 * The live demo's two shared logins. Their emails are random, because Norbix
 * locks a login after 5 wrong passwords and a public email would let anyone
 * lock the demo; they get no default role ("Authenticated"), so a visitor
 * cannot upload or change the login's profile. Email and password go only to
 * demo-deploy.env.local (git-ignored), which the demo server reads.
 */
async function createDemoUsers() {
  const roles = (await norbix('users', 'roles')).roles;
  const deploy = 'demo-deploy.env.local';
  const have = fs.existsSync(deploy) ? fs.readFileSync(deploy, 'utf8') : '';
  const lines = [];
  for (const [key, role] of [
    ['DEMO_VIEWER', 'demo-viewer'],
    ['DEMO_MANAGER', 'demo-manager'],
  ]) {
    if (new RegExp(`^${key}_EMAIL=.+`, 'm').test(have)) {
      console.warn(`demo login ${role} is there (${deploy})`);
      continue;
    }
    const r = roles.find((x) => x.name === role);
    if (!r)
      throw new Error(`Role ${role} is missing: run npm run setup first.`);
    const email = `${role}-${crypto.randomBytes(6).toString('hex')}@restora.example.com`;
    const pw = password();
    process.env.NORBIX_USER_PASSWORD = pw;
    await norbix(
      'users',
      'register',
      '--email',
      email,
      '--name',
      role === 'demo-viewer' ? 'Demo visitor' : 'Demo manager',
      '--role',
      r.viewId,
      '--with-permissions',
      '--skip-default-role',
    );
    delete process.env.NORBIX_USER_PASSWORD;
    lines.push(`${key}_EMAIL=${email}`, `${key}_PASSWORD=${pw}`);
    console.warn(
      `created demo login ${role} (email and password in ${deploy}, not shown)`,
    );
  }
  if (lines.length)
    fs.writeFileSync(
      deploy,
      `${have}${have && !have.endsWith('\n') ? '\n' : ''}${lines.join('\n')}\n`,
      { mode: 0o600 },
    );
}

async function peopleByName(store) {
  return Object.fromEntries(
    (await store.users()).map((u) => [u.generalInfo?.displayName, u.id]),
  );
}

/**
 * Writes the plan: the car, its part groups, the cards (mechanics' cards
 * handed to their mechanic, drawn pictures on some done jobs). Through the AI
 * tools by default; through the SDK when a service key is set (setup/store.mjs).
 */
export async function writePlan(store = openStore(log)) {
  const people = await peopleByName(store);
  const { car } = plan;

  await store.insertOne('cars', {
    ...car,
    arrived_on: Math.floor(Date.now() / 1000) - 9 * 86400,
  });
  const carRow = (await store.find('cars', { name: car.name })).at(0);

  await store.insertMany(
    'part_groups',
    plan.groups.map((g, i) => ({ name: g.name, car: carRow._id, position: i })),
  );
  const groups = await store.find('part_groups', { car: carRow._id });

  let unassigned = 0;
  let pictures = 0;
  for (const g of plan.groups) {
    const group = groups.find((x) => x.name === g.name);
    const cards = [];
    for (const [i, c] of g.cards.entries()) {
      const ai = c.who === 'AI';
      const person = people[c.who];
      if (!ai && !person) unassigned += 1;
      const picture = c.picture ? await store.picture(c.picture) : null;
      if (picture) pictures += 1;
      cards.push({
        title: c.title,
        details: c.details,
        car: carRow._id,
        part_group: group._id,
        position: i,
        assignee_kind: ai ? 'ai' : 'person',
        ...(ai ? { part_name: c.part } : person ? { assignee: person } : {}),
        status: c.state,
        ...(picture ? { photos: [picture] } : {}),
      });
    }
    await store.insertMany('cards', cards);
  }

  // A mechanic reads only the cards they own: hand each person card to its mechanic.
  const cards = (
    await store.find('cards', { car: carRow._id, assignee_kind: 'person' })
  ).filter((c) => c.assignee);
  await inBatches(cards, 6, (c) => store.giveTo('cards', c._id, c.assignee));

  if (log.length)
    fs.writeFileSync(
      'setup/plan/tool-calls.local.json',
      JSON.stringify(log, null, 2) + '\n',
    );
  const total = plan.groups.flatMap((g) => g.cards).length;
  console.warn(
    `Board written through ${store.kind}: 1 car, ${groups.length} part groups, ${total} cards (${cards.length} given to mechanics, ${total - cards.length - unassigned} for the AI${unassigned ? `, ${unassigned} without a mechanic: no test logins` : ''}), ${pictures} drawn pictures.`,
  );
  return carRow;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  (async () => {
    if (process.argv.includes('--demo-users')) return createDemoUsers();
    if (process.argv.includes('--with-test-users')) await createTestUsers();
    await writePlan();
  })().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
