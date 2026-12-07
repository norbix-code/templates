// Proves, against the real Norbix project, that the live demo's limits are
// Norbix policies and not hidden buttons: it signs in as the two demo logins
// through the SDK and tries what each may and may not do.
//
//   npm run test:demo-access
//
// Needs PROJECT_ID (.env.local) and DEMO_VIEWER_* / DEMO_MANAGER_* (from
// demo-deploy.env.local or the environment). Without them it says so and
// exits 0 without testing: a skipped run proves nothing.
//
// It changes nothing in the shared board: the manager's writes go to one
// throwaway card it adds itself (the nightly reset removes it). It starts no
// AI search (that would cost a model call).
import { existsSync, readFileSync } from 'node:fs';
import { Norbix } from '@norbix.ai/ts';

function readEnv(path) {
  if (!existsSync(path)) return {};
  return Object.fromEntries(
    readFileSync(path, 'utf8')
      .split('\n')
      .filter((l) => l.includes('=') && !l.startsWith('#'))
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
  );
}
const env = {
  ...readEnv('.env.local'),
  ...readEnv('demo-deploy.env.local'),
  ...process.env,
};
const need = [
  'PROJECT_ID',
  'DEMO_VIEWER_EMAIL',
  'DEMO_VIEWER_PASSWORD',
  'DEMO_MANAGER_EMAIL',
  'DEMO_MANAGER_PASSWORD',
];
const missing = need.filter((k) => !env[k]);
if (missing.length) {
  console.warn(`SKIPPED: not set: ${missing.join(', ')}. Nothing was tested.`);
  process.exit(0);
}

/** A signed-in client, and its own login id (the token's cm_auth_id). */
async function signIn(email, password) {
  const norbix = new Norbix({
    projectId: env.PROJECT_ID,
    region: env.NORBIX_REGION || undefined,
  });
  const res = await norbix.login({ userName: email, password });
  const claims = JSON.parse(
    Buffer.from(res.bearerToken?.split('.')[1] ?? '', 'base64url').toString() ||
      '{}',
  );
  norbix.ownId = claims.cm_auth_id;
  return norbix;
}

let failed = 0;
let gaps = 0;
/** A refusal Norbix should give but does not yet: reported, not failed. */
async function gap(what, call) {
  try {
    await call();
    gaps += 1;
    console.warn(
      `GAP (Norbix)  ${what}: allowed. See docs/demo-mode.md, "Open gaps".`,
    );
  } catch (e) {
    console.warn(
      `PASS  ${what}: refused  (${String(e?.message ?? e).slice(0, 90)})`,
    );
  }
}
async function check(what, call, shouldWork) {
  let worked = true;
  let note;
  try {
    note = JSON.stringify(await call()).slice(0, 70);
  } catch (e) {
    worked = false;
    note = String(e?.message ?? e).slice(0, 90);
  }
  const pass = worked === shouldWork;
  if (!pass) failed += 1;
  console.warn(
    `${pass ? 'PASS' : 'FAIL'}  ${what}: ${worked ? 'allowed' : 'refused'}  (${note})`,
  );
}

const viewer = await signIn(env.DEMO_VIEWER_EMAIL, env.DEMO_VIEWER_PASSWORD);
const manager = await signIn(env.DEMO_MANAGER_EMAIL, env.DEMO_MANAGER_PASSWORD);
const someCard = (
  await viewer.api.database.find({ collectionName: 'cards', pageSize: 1 })
).list?.items?.[0];
if (!someCard)
  throw new Error('No card on the shared board: run npm run reset -- --demo');
const mechanic = (
  await viewer.api.database.find({
    collectionName: 'cards',
    filter: JSON.stringify({ assignee_kind: 'person' }),
    pageSize: 1,
  })
).list?.items?.[0]?.assignee;

const upload = (n) =>
  n.api.files.requestUploadUrl({
    filesIntegrationId: env.FILES_INTEGRATION_ID ?? 'int_none',
    path: 'cards/demo-check.png',
    contentType: 'image/png',
  });

console.warn('\n— demo-viewer: reads, changes nothing');
for (const c of ['cars', 'part_groups', 'cards', 'offers'])
  await check(
    `reads ${c}`,
    () => viewer.api.database.find({ collectionName: c, pageSize: 2 }),
    true,
  );
await check(
  'adds a card',
  () =>
    viewer.api.database.insertOne({
      collectionName: 'cards',
      document: JSON.stringify({ ...strip(someCard), title: 'Viewer check' }),
    }),
  false,
);
await check(
  'changes a card',
  () =>
    viewer.api.database.updateOne({
      collectionName: 'cards',
      id: someCard._id,
      update: '{"status":"done"}',
    }),
  false,
);
await check(
  'starts an AI search (sets a card to searching)',
  () =>
    viewer.api.database.updateOne({
      collectionName: 'cards',
      id: someCard._id,
      update: '{"status":"searching"}',
    }),
  false,
);
await check(
  'deletes a card',
  () =>
    viewer.api.database.deleteOne({
      collectionName: 'cards',
      id: someCard._id,
    }),
  false,
);
await check(
  'lists the users',
  () => viewer.api.membership.getUsers({ pageSize: 5 }),
  false,
);
await check('uploads a photo', () => upload(viewer), false);
await check(
  'stays signed in when another visitor signs out the way the app does',
  async () => {
    const other = await signIn(env.DEMO_VIEWER_EMAIL, env.DEMO_VIEWER_PASSWORD);
    other.logout();
    return viewer.api.database.find({ collectionName: 'cards', pageSize: 1 });
  },
  true,
);
await check(
  'changes its own profile',
  () =>
    viewer.api.membership.updateUser({
      id: viewer.ownId,
      userGeneralInfo: { displayName: 'Changed by a visitor' },
    }),
  false,
);

console.warn('\n— demo-manager: reads, adds, edits; deletes nothing');
let mine = null;
await check(
  'adds a card',
  async () => {
    const r = await manager.api.database.insertOne({
      collectionName: 'cards',
      document: JSON.stringify({
        ...strip(someCard),
        title: 'Manager check (demo test)',
        status: 'todo',
      }),
    });
    mine = r.id;
    return r;
  },
  true,
);
if (mine) {
  await check(
    'edits that card',
    () =>
      manager.api.database.updateOne({
        collectionName: 'cards',
        id: mine,
        update: '{"status":"in_progress"}',
      }),
    true,
  );
  if (mechanic)
    await check(
      'gives that card to a mechanic (record owner)',
      () =>
        manager.api.database.changeResponsibility({
          collectionName: 'cards',
          id: mine,
          newResponsibleUserId: mechanic,
        }),
      true,
    );
  await check(
    'deletes that card',
    () => manager.api.database.deleteOne({ collectionName: 'cards', id: mine }),
    false,
  );
}
await check(
  'deletes many cards by filter',
  () =>
    manager.api.database.deleteMany({
      collectionName: 'cards',
      filter: '{"title":"Manager check (demo test)"}',
    }),
  false,
);
await check(
  'deletes an offer',
  () =>
    manager.api.database.deleteMany({
      collectionName: 'offers',
      filter: '{}',
    }),
  false,
);
await check(
  'lists the users',
  () => manager.api.membership.getUsers({ pageSize: 5 }),
  false,
);
await check(
  'invites a user',
  () =>
    manager.api.membership.inviteUser({
      email: 'someone@example.com',
      fullName: 'Some One',
    }),
  false,
);
await check(
  'changes its own profile',
  () =>
    manager.api.membership.updateUser({
      id: manager.ownId,
      userGeneralInfo: { displayName: 'Changed by a visitor' },
    }),
  false,
);
await check('uploads a photo', () => upload(manager), false);
console.warn('\n— a stranger, not signed in');
await check(
  'signs up with an email (public sign-up is off)',
  () =>
    new Norbix({
      projectId: env.PROJECT_ID,
      region: env.NORBIX_REGION || undefined,
    }).api.membership.saveEmailUser({
      email: `stranger-${Date.now()}@example.com`,
      password: `Stranger-${Date.now()}-pw!`,
    }),
  false,
);

// Last, because if Norbix allows it, every session of this login ends
// (the credential version changes). Same password as new: nothing else changes.
console.warn("\n— a shared login's password");
await gap('demo-viewer changes its own password', () =>
  viewer.api.membership.changePassword({
    currentPassword: env.DEMO_VIEWER_PASSWORD,
    newPassword: env.DEMO_VIEWER_PASSWORD,
  }),
);

console.warn(
  (failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed.') +
    (gaps ? ` ${gaps} known Norbix gap(s) reported above.` : ''),
);
process.exit(failed ? 1 : 0);

/** A card's own fields, without its id and Norbix's metadata. */
function strip(card) {
  const rest = { ...card };
  for (const k of ['_id', '_meta', 'photos', 'chosen_offer']) delete rest[k];
  return rest;
}
