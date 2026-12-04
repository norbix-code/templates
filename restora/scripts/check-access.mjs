// Checks, through the SDK, that each mechanic sees and changes only their own
// cards, and that Ray sees the whole board. Signs in as the test logins.
//
// Run: node scripts/check-access.mjs   (reads demo-logins.local and .env)
import fs from 'node:fs';
import { Norbix } from '@norbix.ai/ts';
import { projectId, setting } from '../setup/lib/norbix-cli.mjs';

const PROJECT_ID = projectId();

const REGION = setting('NORBIX_REGION') || undefined;

// demo-logins.local: "Name | Role | email | password | usr_…" per line
const logins = fs
  .readFileSync('demo-logins.local', 'utf8')
  .split('\n')
  .filter((l) => l.includes('|'))
  .map((l) => l.split('|').map((s) => s.trim()))
  .map(([name, role, email, password, id]) => ({
    name,
    role,
    email,
    password,
    id,
  }));

async function signIn(first) {
  const login = logins.find((l) => l.name.startsWith(first));
  if (!login) throw new Error(`No login for ${first} in demo-logins.local`);
  const norbix = new Norbix({ projectId: PROJECT_ID, region: REGION });
  await norbix.login({ userName: login.email, password: login.password });
  return { norbix, ...login };
}

let failed = 0;
async function check(what, call, shouldWork) {
  let ok = true;
  let note = '';
  try {
    note = JSON.stringify(await call()).slice(0, 70);
  } catch (e) {
    ok = false;
    note = String(e.message ?? e).slice(0, 90);
  }
  const pass = ok === shouldWork;
  if (!pass) failed += 1;
  console.warn(
    `${pass ? 'PASS' : 'FAIL'}  ${what}  (${ok ? 'allowed' : 'refused'}: ${note})`,
  );
}

function expect(what, pass) {
  if (!pass) failed += 1;
  console.warn(`${pass ? 'PASS' : 'FAIL'}  ${what}`);
}

const own = async (who) =>
  (
    await who.norbix.api.database.findOwn({
      collectionName: 'cards',
      pageSize: 100,
    })
  ).list?.items ?? [];

async function main() {
  const ray = await signIn('Ray');
  const daan = await signIn('Daan');
  const hannah = await signIn('Hannah');

  const all =
    (
      await ray.norbix.api.database.find({
        collectionName: 'cards',
        pageSize: 100,
      })
    ).list?.items ?? [];
  expect(`Ray sees the whole board (${all.length} cards)`, all.length > 0);

  const daanCards = await own(daan);
  const hannahCards = await own(hannah);
  expect(
    `Daan's list holds only cards given to Daan (${daanCards.length})`,
    daanCards.length > 0 && daanCards.every((c) => c.assignee === daan.id),
  );
  expect(
    `Hannah's list holds only cards given to Hannah (${hannahCards.length})`,
    hannahCards.length > 0 &&
      hannahCards.every((c) => c.assignee === hannah.id),
  );
  const hannahCard = hannahCards[0];
  const daanCard = daanCards.find((c) => c.status !== 'done') ?? daanCards[0];

  await check(
    'Daan reads every card',
    () => daan.norbix.api.database.find({ collectionName: 'cards' }),
    false,
  );
  await check(
    "Daan reads Hannah's card by id",
    () =>
      daan.norbix.api.database.findOne({
        collectionName: 'cards',
        id: hannahCard._id,
      }),
    false,
  );
  await check(
    "Daan changes Hannah's card",
    () =>
      daan.norbix.api.database.updateOne({
        collectionName: 'cards',
        id: hannahCard._id,
        update: JSON.stringify({ status: 'done' }),
      }),
    false,
  );
  await check(
    'Daan moves his own card (and back)',
    async () => {
      const opts = { collectionName: 'cards', id: daanCard._id };
      await daan.norbix.api.database.updateOne({
        ...opts,
        update: JSON.stringify({ status: 'in_progress' }),
      });
      return daan.norbix.api.database.updateOne({
        ...opts,
        update: JSON.stringify({ status: daanCard.status }),
      });
    },
    true,
  );
  await check(
    'Daan reads the offers',
    () => daan.norbix.api.database.find({ collectionName: 'offers' }),
    false,
  );
  await check(
    'Daan deletes a card',
    () =>
      daan.norbix.api.database.deleteOne({
        collectionName: 'cards',
        id: hannahCard._id,
      }),
    false,
  );
  await check(
    'Daan reads the column names',
    () => daan.norbix.api.database.find({ collectionName: 'part_groups' }),
    true,
  );
  await check(
    'Daan lists the other users',
    () => daan.norbix.api.membership.getUsers({ pageSize: 10 }),
    false,
  );

  console.warn(failed ? `${failed} check(s) failed` : 'All checks passed');
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
