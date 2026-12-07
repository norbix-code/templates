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
// It changes nothing in the shared demo data: the manager's writes go to one
// throwaway owner it adds itself (the nightly reset removes it).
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
  const norbix = new Norbix({ projectId: env.PROJECT_ID });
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
const firstPet = (
  await viewer.api.database.find({ collectionName: 'pets', pageSize: 1 })
).list?.items?.[0];
if (!firstPet)
  throw new Error(
    'No pet in the shared demo data: run npm run reset -- --demo',
  );
const somePet = firstPet._id;

// a campaign and an upload: what a demo login must never be able to start
const campaign = (n) =>
  n.api.notifications.createSmsCampaign({
    templateId: env.OFFER_SMS_TEMPLATE_ID ?? 'tmpl_none',
    integrationId: env.SMS_INTEGRATION_ID ?? 'int_none',
    deliveryType: 'PhoneNumbers',
    phoneNumbers: {
      recipientsSourceType: 'PhoneNumbers',
      phoneNumbers: ['+15035550100'],
    },
    sendNow: true,
  });
const upload = (n) =>
  n.api.files.requestUploadUrl({
    filesIntegrationId: env.FILES_INTEGRATION_ID ?? 'int_none',
    path: 'pets/demo-check.txt',
    contentType: 'text/plain',
  });

console.warn('\n— demo-viewer: reads, changes nothing');
await check(
  'reads pets',
  () => viewer.api.database.find({ collectionName: 'pets', pageSize: 3 }),
  true,
);
await check(
  'adds an owner',
  () =>
    viewer.api.database.insertOne({
      collectionName: 'owners',
      document: '{"first_name":"Viewer","last_name":"Check"}',
    }),
  false,
);
await check(
  'changes a pet',
  () =>
    viewer.api.database.updateOne({
      collectionName: 'pets',
      id: somePet,
      update: '{"notes":"viewer was here"}',
    }),
  false,
);
await check(
  'deletes a pet',
  () => viewer.api.database.deleteOne({ collectionName: 'pets', id: somePet }),
  false,
);
await check(
  'lists the users',
  () => viewer.api.membership.getUsers({ pageSize: 5 }),
  false,
);
await check('sends an SMS', () => campaign(viewer), false);
await check('uploads a file', () => upload(viewer), false);

// Many visitors share this login. The app's sign-out is the SDK's logout(),
// which only forgets the token in that browser: it cannot end other sessions.
await check(
  'stays signed in when another visitor signs out the way the app does',
  async () => {
    const other = await signIn(env.DEMO_VIEWER_EMAIL, env.DEMO_VIEWER_PASSWORD);
    other.logout();
    return viewer.api.database.find({ collectionName: 'pets', pageSize: 1 });
  },
  true,
);
// A shared login's own profile (and so its password) must stay as it is.
await check(
  'changes its own profile',
  () =>
    viewer.api.membership.updateUser({
      id: viewer.ownId,
      userGeneralInfo: { displayName: 'Changed by a visitor' },
    }),
  false,
);

console.warn(
  '\n— demo-manager: reads, adds, edits; deletes nothing, sends nothing',
);
await check(
  'reads pets',
  () => manager.api.database.find({ collectionName: 'pets', pageSize: 3 }),
  true,
);
let mine = null;
await check(
  'adds an owner',
  async () => {
    const r = await manager.api.database.insertOne({
      collectionName: 'owners',
      document: '{"first_name":"Manager","last_name":"Check (demo test)"}',
    });
    mine = r.id;
    return r;
  },
  true,
);
if (mine) {
  await check(
    'edits that owner',
    () =>
      manager.api.database.updateOne({
        collectionName: 'owners',
        id: mine,
        update: '{"city":"Portland"}',
      }),
    true,
  );
  await check(
    'deletes that owner',
    () =>
      manager.api.database.deleteOne({ collectionName: 'owners', id: mine }),
    false,
  );
}
await check(
  'deletes many owners by filter',
  () =>
    manager.api.database.deleteMany({
      collectionName: 'owners',
      filter: '{"last_name":"Check (demo test)"}',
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
await check('sends an SMS', () => campaign(manager), false);
await check(
  'changes its own profile',
  () =>
    manager.api.membership.updateUser({
      id: manager.ownId,
      userGeneralInfo: { displayName: 'Changed by a visitor' },
    }),
  false,
);
await check('uploads a file', () => upload(manager), false);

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
