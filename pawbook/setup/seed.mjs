// npm run seed: the demo clinic (setup/demo-data.mjs) in your Norbix project.
//
//   npm run seed -- --with-users   also make the test users: 3 staff logins and
//                                  25 owners as Norbix people. ASK THE USER FIRST.
//   npm run seed                   records only; uses the people that already exist
//   npm run seed -- --dry-run      print what it would write
//
// The five collections are emptied and written again, every date counted from
// today: Bella (the first pet) has her birthday today, a visit at 10:30 and her
// vaccine due in 7 days; three visits are booked for tomorrow; the week is full.
// Staff passwords go to demo-logins.local (git-ignored). Owners never sign in.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { DRY, ROOT, flag, keep, nbx, state, step } from './lib.mjs';
import {
  NOTES,
  OWNERS,
  PETS,
  PRODUCTS,
  REASONS,
  STAFF,
  TREATMENTS,
} from './demo-data.mjs';

const LOGINS = join(ROOT, 'demo-logins.local');
const DAY = 86400;
const TODAY = Math.floor(Date.now() / 1000 / DAY) * DAY;
const at = (days, hour = 0, minute = 0) =>
  TODAY + days * DAY + hour * 3600 + minute * 60;

// The same clinic every time (a seeded random), only the dates move with today.
let seed = 7;
const rand = () =>
  (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = (list) => list[Math.floor(rand() * list.length)];

const items = (answer) =>
  answer?.list?.items ?? answer?.items ?? (Array.isArray(answer) ? answer : []);
const rid = (r) => (typeof r._id === 'object' ? r._id.$oid : r._id);
const password = (n) => randomBytes(n).toString('base64url');

function write(what, ...cmd) {
  console.log(`  ${DRY ? 'would' : '→'} ${what}`);
  return DRY ? {} : nbx(...cmd);
}

function readLogins() {
  if (!existsSync(LOGINS)) return {};
  return Object.fromEntries(
    readFileSync(LOGINS, 'utf8')
      .split('\n')
      .filter((l) => l.includes('=') && !l.startsWith('#'))
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
  );
}

/** Staff and owners as Norbix users; makes them only with --with-users. */
function people(withUsers) {
  step(
    `People: ${withUsers ? 'making the test users that are missing' : 'the existing test users (no new ones)'}`,
  );
  const users = {};
  for (const u of items(nbx('users', 'list', '--page-size', '200'))) {
    const email = (u.email ?? u.generalInfo?.primaryEmail ?? '').toLowerCase();
    if (email) users[email] = u.id;
  }
  const logins = readLogins();
  let newLogins = false;
  const ensure = (email, first, last, role, pass, extra = []) => {
    const found = users[email.toLowerCase()];
    if (found) return found;
    if (!withUsers) return null;
    const answer = write(
      `user ${first} ${last} (${role})`,
      'users',
      'register',
      '--email',
      email,
      '--password',
      pass,
      '--first-name',
      first,
      '--last-name',
      last,
      '--name',
      `${first} ${last}`,
      '--with-permissions',
      '--role',
      role,
      ...extra,
    );
    return answer.id ?? `<${email}>`;
  };

  const staff = {};
  for (const s of STAFF) {
    if (!logins[`${s.key}_PASSWORD`] && withUsers) {
      logins[`${s.key}_EMAIL`] = s.email;
      logins[`${s.key}_PASSWORD`] = password(12);
      newLogins = true;
    }
    staff[s.key] = ensure(
      s.email,
      s.first,
      s.last,
      s.role,
      logins[`${s.key}_PASSWORD`] ?? password(12),
    );
  }
  if (newLogins && !DRY) {
    writeFileSync(
      LOGINS,
      '# Pawbook demo logins (made-up people). Never commit.\n' +
        Object.entries(logins)
          .map(([k, v]) => `${k}=${v}\n`)
          .join(''),
    );
    console.log('  → staff passwords written to demo-logins.local');
  }

  const owners = OWNERS.map((o, i) => {
    const email =
      `${o.first}.${o.last}`.toLowerCase().replaceAll(' ', '') + '@example.com';
    const phone = `+1503555${String(100 + i).padStart(4, '0')}`; // 555-0100…0199: kept for fiction
    // Owners never sign in: a long random password nobody keeps.
    const uid = ensure(email, o.first, o.last, 'Pet owner', password(24), [
      '--city',
      o.city,
    ]);
    if (uid && (withUsers || !DRY)) {
      write(
        `${o.first} ${o.last}: phone, offers ${o.offers ? 'yes' : 'no'}`,
        'users',
        'update',
        uid,
        '--phone',
        phone,
        '--first-name',
        o.first,
        '--last-name',
        o.last,
        '--name',
        `${o.first} ${o.last}`,
      );
      // The answer to offers: "no" blocks all marketing to the person. (Not the
      // topic "offers" alone: a campaign to such a person never completes.)
      write(
        `  (Norbix marketing preferences: ${o.offers ? 'offers allowed' : 'all marketing blocked'})`,
        'api',
        'membership',
        'user',
        'preferences',
        'update',
        '--body',
        JSON.stringify({
          id: uid,
          blockAllMarketingMessages: !o.offers,
          blockedTags: {},
        }),
        '--yes',
      );
    }
    return { uid, email, phone };
  });
  const missing =
    owners.filter((o) => !o.uid).length +
    Object.values(staff).filter((x) => !x).length;
  if (missing && !withUsers) {
    console.error(
      `\n✗ ${missing} test users do not exist yet. Ask the user, then run: npm run seed -- --with-users`,
    );
    process.exit(3);
  }
  keep('staff', staff);
  return { staff, owners };
}

function insert(collection, docs) {
  write(
    `${docs.length} ${collection}`,
    'db',
    'insert-many',
    collection,
    '--docs',
    JSON.stringify(docs),
  );
  if (DRY) return docs.map((d, i) => ({ ...d, _id: `dry_${collection}_${i}` }));
  return items(nbx('db', 'find', collection, '--page-size', '500'));
}

export function seedClinic({ withUsers = false, clear = true } = {}) {
  const { staff, owners: people_ } = people(withUsers);
  const vets = [staff.LUCAS, staff.HANNAH];

  if (clear) {
    step('Clear the five collections');
    for (const c of ['visits', 'pets', 'products', 'treatments', 'owners'])
      write(`empty ${c}`, 'db', 'delete', c, '--all', '--yes');
  }

  step('Treatments and products');
  const treatments = insert('treatments', TREATMENTS);
  const tid = Object.fromEntries(treatments.map((t) => [t.name, rid(t)]));
  insert(
    'products',
    PRODUCTS.map((p) => ({
      name: p.name,
      kind: p.kind,
      species: p.species,
      for_conditions: p.for_conditions,
      price: { value: p.price, currency: 'USD' },
      in_stock_since: at(-p.days_in_stock),
      description: p.description,
    })),
  );

  step('Owners');
  const owners = insert(
    'owners',
    OWNERS.map((o, i) => ({
      first_name: o.first,
      last_name: o.last,
      email: people_[i].email,
      phone: `+1 503 555 ${people_[i].phone.slice(-4)}`,
      city: o.city,
      address: `${int(2, 180)} ${pick(['Elm', 'Mill', 'Station', 'Park', 'Church', 'Canal'])} ${pick(['Street', 'Road', 'Lane'])}`,
      login: people_[i].uid,
      client_since: at(-int(200, 2400)),
    })),
  );
  const ownerByEmail = Object.fromEntries(owners.map((o) => [o.email, o]));
  const ownerId = (i) => rid(DRY ? owners[i] : ownerByEmail[people_[i].email]);

  step('Pets, and what is booked this week');
  const slots = [];
  for (let d = 0; d < 7; d++)
    for (const [h, m] of [
      [9, 0],
      [9, 30],
      [10, 30],
      [11, 0],
      [14, 0],
      [15, 30],
      [16, 0],
    ])
      slots.push([d, h, m]);
  slots.sort(() => rand() - 0.5);
  const booked = {}; // pet index → [days, hour, minute, reason, vet]
  const plans = [];
  const petDocs = PETS.map((p, n) => {
    const born = new Date(TODAY * 1000);
    born.setUTCFullYear(born.getUTCFullYear() - p.age);
    if (n === 0) {
      /* Bella: birthday today */
    } else if (n === 7) born.setUTCDate(born.getUTCDate() + 12);
    else born.setUTCDate(born.getUTCDate() - int(1, 360));
    const vaccine = {
      dog: 'DHPP vaccine',
      cat: 'FVRCP vaccine',
      rabbit: 'RHDV2 vaccine',
    }[p.species];
    const due = [0, 10, 16].includes(n)
      ? 7
      : pick([-20, 15, 24, 40, 61, 95, 130, 170, 220, 300]);
    const weight =
      n === 0
        ? 11.4
        : {
            dog: 6 + rand() * 32,
            cat: 3.2 + rand() * 3.3,
            rabbit: 1.2 + rand() * 1.2,
          }[p.species];
    plans.push({ due, weight, vaccine });
    if (n === 0) booked[n] = [0, 10, 30, 'Stomach check', staff.LUCAS];
    // a full morning and afternoon today, three pets tomorrow (the visit reminders)
    else if ([5, 9, 17, 26].includes(n))
      booked[n] = [
        0,
        ...{ 5: [9, 30], 9: [11, 0], 17: [14, 0], 26: [16, 0] }[n],
        pick([...REASONS.check, ...REASONS.sick]),
        pick(vets),
      ];
    else if ([3, 12, 21].includes(n))
      booked[n] = [
        1,
        ...{ 3: [9, 0], 12: [11, 30], 21: [15, 0] }[n],
        pick(REASONS.check),
        pick(vets),
      ];
    else if (slots.length && rand() < 0.55)
      booked[n] = [
        ...slots.pop(),
        pick([...REASONS.check, ...REASONS.sick]),
        pick(vets),
      ];
    const bornS = Math.floor(born.getTime() / 1000);
    return {
      name: p.name,
      species: p.species,
      breed: p.breed,
      sex: p.sex,
      color: p.color,
      birth_date: bornS,
      birthday: new Date(bornS * 1000).toISOString().slice(5, 10),
      neutered: rand() < 0.7,
      microchip: `9851${int(1e10, 1e11 - 1)}`,
      weight_kg: Math.round(weight * 10) / 10,
      allergies: p.allergies,
      conditions: p.needs,
      pet_owner: ownerId(p.owner),
      owner_login: people_[p.owner].uid,
      vaccine_name: vaccine,
      vaccine_due: at(due, 9),
      ...(booked[n]
        ? { next_visit: at(booked[n][0], booked[n][1], booked[n][2]) }
        : {}),
    };
  });
  const pets = insert('pets', petDocs);
  const petId = (n) =>
    rid(
      DRY
        ? pets[n]
        : pets.find(
            (x) =>
              x.name === petDocs[n].name &&
              x.pet_owner === petDocs[n].pet_owner,
          ),
    );

  step('Visits: a year of history and the week ahead');
  const visits = [];
  petDocs.forEach((doc, n) => {
    const { due, weight, vaccine } = plans[n];
    let history = [
      [due - 365, 'Vaccination', [vaccine, 'Annual health check']],
    ];
    for (let k = int(2, 5); k > 0; k--)
      history.push([
        -int(10, 360),
        pick(REASONS[pick(['check', 'sick', 'sick'])]),
        [],
      ]);
    if (doc.conditions.includes('dental_care'))
      history.push([
        -int(40, 200),
        'Dental cleaning',
        ['Dental cleaning', 'Blood test'],
      ]);
    if (n === 0)
      history = [
        [-330, 'Vaccination', [vaccine, 'Annual health check']],
        [-210, 'Upset stomach for two days', ['Blood test']],
        [-196, 'Follow-up check', ['Weight check']],
        [-92, 'Scratching a lot', ['Flea and tick treatment']],
        [-35, 'Weight check', ['Weight check', 'Deworming']],
      ];
    for (const [days, reason, given] of history.sort((a, b) => a[0] - b[0])) {
      if (days >= 0) continue;
      visits.push({
        pet: petId(n),
        pet_owner: doc.pet_owner,
        date: at(days, pick([9, 10, 11, 14, 15, 16]), pick([0, 30])),
        status: 'done',
        vet: pick(vets),
        reason,
        weight_kg: Math.round(weight * (0.94 + rand() * 0.1) * 10) / 10,
        treatments: given.map((g) => tid[g]).filter(Boolean),
        notes: NOTES[reason] ?? NOTES['Annual check-up'],
      });
    }
  });
  for (const [n, [d, h, m, reason, vet]] of Object.entries(booked)) {
    visits.push({
      pet: petId(n),
      pet_owner: petDocs[n].pet_owner,
      date: at(d, h, m),
      status: 'booked',
      vet,
      reason,
    });
  }
  insert('visits', visits);
  console.log(
    `\n  ${OWNERS.length} owners, ${PETS.length} pets, ${visits.length} visits (${Object.keys(booked).length} booked), ` +
      `${TREATMENTS.length} treatments, ${PRODUCTS.length} products`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    seedClinic({ withUsers: flag('--with-users') });
    console.log(
      DRY
        ? '\nDry run: nothing was written.'
        : '\nDone. npm run dev, sign in with a login from demo-logins.local.',
    );
  } catch (e) {
    console.error(`\n✗ ${e.message}`);
    process.exit(1);
  }
}
void state;
