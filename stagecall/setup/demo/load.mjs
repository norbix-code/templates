// The demo conference into the project: what `npm run seed` and `npm run
// reset` share. Uses the Norbix CLI (setup/lib/norbix.mjs), never the app.
//
// What it leaves: 3 proposals waiting for the organiser (each starts the
// workflow "Proposal review"), 31 talks in the schedule, one accepted talk
// with no slot, 4 free slots, 47 paid tickets with room plans. The demo
// speaker Daan has no proposal yet and the demo attendee Emily no ticket yet:
// both do it live.

import { settings } from '../lib/norbix.mjs';
import {
  ACCEPTED,
  attendees,
  DECLINED,
  IN_REVIEW,
  ROOMS,
  slots,
  SPEAKERS,
  TICKET,
} from './demo-data.mjs';

export const COLLECTIONS = [
  'tickets',
  'attendees',
  'talks',
  'slots',
  'speakers',
  'rooms',
];

/** The demo speakers who have a login (made by `npm run seed -- --users`). */
const DEMO_LOGINS = {
  priya: settings.PRIYA_USER_ID,
  daan: settings.DAAN_USER_ID,
  marcus: settings.MARCUS_USER_ID,
};

/** A small steady random (the same room plans every time). */
function rand(seed) {
  let s = seed + 7;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** How many rows a collection holds (through the store in use). */
export async function count(store, collection) {
  return store.count(collection);
}

export async function loadDemo(store, { dry = false, linkLogins = true } = {}) {
  // The live demo's reset ties no record to a login (its key may not).
  const LOGINS = linkLogins ? DEMO_LOGINS : {};
  const all = (c) => store.findAll(c);
  const insertMany = async (c, docs) => {
    if (dry) return console.log(`  would insert ${docs.length} ${c}`);
    for (let i = 0; i < docs.length; i += 100)
      await store.insertMany(c, docs.slice(i, i + 100));
  };
  const owner = async (c, id, userId) => {
    if (!dry && userId) await store.changeOwner(c, id, userId);
  };

  console.log('Rooms and slots');
  await insertMany(
    'rooms',
    ROOMS.map(({ key: _key, ...room }) => room),
  );
  const roomId = Object.fromEntries(
    dry
      ? ROOMS.map((r) => [r.key, `<${r.key}>`])
      : (await all('rooms')).map((r) => [
          ROOMS.find((x) => x.name === r.name)?.key,
          r._id,
        ]),
  );
  const SLOTS = slots();
  await insertMany(
    'slots',
    SLOTS.map(({ key: _key, room, ...s }) => ({ ...s, room: roomId[room] })),
  );
  const slotId = {};
  for (const s of dry ? [] : await all('slots')) {
    const key = Object.entries(roomId).find(([, id]) => id === s.room)?.[0];
    slotId[`${s.day}-${s.starts.replace(':', '')}-${key}`] = s._id;
  }

  console.log('Speakers');
  const SPEAKER_DOCS = SPEAKERS.map(([key, name, company, country, bio]) => ({
    name,
    // the speakers with a login use their login's address
    email:
      settings[`${key.toUpperCase()}_EMAIL`] ??
      `${name.toLowerCase().replace(/[’']/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ /g, '.')}@example.com`,
    company,
    country,
    bio,
    ...(LOGINS[key] ? { user: LOGINS[key] } : {}),
    key,
  }));
  await insertMany(
    'speakers',
    SPEAKER_DOCS.map(({ key: _key, ...s }) => s),
  );
  const speakerByKey = {};
  for (const s of dry ? [] : await all('speakers')) {
    const doc = SPEAKER_DOCS.find((d) => d.email === s.email);
    if (!doc) continue;
    speakerByKey[doc.key] = { ...doc, _id: s._id };
    await owner('speakers', s._id, LOGINS[doc.key]);
  }

  console.log('Talks');
  const talkDoc = (t, status, slot) => {
    const sp = speakerByKey[t.speaker] ?? {
      _id: `<${t.speaker}>`,
      name: t.speaker,
      email: '',
    };
    return {
      title: t.title,
      abstract: t.abstract,
      level: t.level,
      track: t.track,
      speaker: sp._id,
      speaker_name: sp.name,
      speaker_email: sp.email,
      status,
      ...(slot ? { slot } : {}),
      ...(LOGINS[t.speaker] ? { submitted_by: LOGINS[t.speaker] } : {}),
    };
  };
  await insertMany('talks', [
    ...ACCEPTED.map(([t, slot]) =>
      talkDoc(t, 'accepted', slot ? slotId[slot] : null),
    ),
    ...DECLINED.map((t) => talkDoc(t, 'declined', null)),
  ]);
  const talks = dry ? [] : await all('talks');
  for (const t of talks) {
    const login = Object.values(LOGINS).find(
      (id) => id && id === t.submitted_by,
    );
    if (login) await owner('talks', t._id, login);
  }
  const placed = talks.filter((t) => t.slot);

  console.log('Attendees and tickets');
  const people = attendees();
  await insertMany(
    'attendees',
    people.map(({ seed, ...p }) => {
      const r = rand(seed);
      const plan = new Set();
      const want = 4 + Math.floor(r() * 3);
      while (plan.size < Math.min(want, placed.length))
        plan.add(placed[Math.floor(r() * placed.length)]._id);
      return { ...p, plan: [...plan] };
    }),
  );
  const now = Math.floor(Date.now() / 1000);
  await insertMany(
    'tickets',
    (dry ? people : await all('attendees')).map((a, i) => ({
      attendee: a._id ?? '<attendee>',
      attendee_name: a.name,
      email: a.email,
      kind: TICKET.kind,
      price: TICKET.price,
      status: 'paid',
      payment_ref: `pi_demo_${String(1000 + i)}`,
      paid_at: now - (people.length - i) * 6 * 3600,
    })),
  );

  // One by one: a bulk insert fires only the bulk event, which does not start
  // the workflow "Proposal review".
  console.log(
    'Proposals in review (each starts the workflow "Proposal review")',
  );
  for (const t of IN_REVIEW) {
    if (dry) {
      console.log(`  would send "${t.title}"`);
      continue;
    }
    const id = await store.insertOne('talks', talkDoc(t, 'submitted', null));
    if (id && LOGINS[t.speaker]) await owner('talks', id, LOGINS[t.speaker]);
  }

  return `${ROOMS.length} rooms, ${SLOTS.length} slots, ${SPEAKER_DOCS.length} speakers, ${ACCEPTED.length + DECLINED.length + IN_REVIEW.length} talks, ${people.length} paid tickets`;
}
