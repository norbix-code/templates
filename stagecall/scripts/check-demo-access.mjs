// Proves, against the real Norbix project, that the live demo's limits are
// Norbix policies and not hidden buttons: it signs in as the two demo logins
// through the SDK and tries what each may and may not do.
//
//   npm run test:demo-access
//
// Needs PROJECT_ID (.env / .env.local) and DEMO_VIEWER_* / DEMO_MANAGER_*
// (demo-deploy.env.local or the environment). Without them it says so and
// exits 0 without testing: a skipped run proves nothing.
//
// It changes nothing in the shared demo data: the manager's writes go to an
// attendee and a talk it adds itself ("… (demo test)"; the nightly reset
// removes them). The talk starts the review workflow, which the manager then
// declines: the decline email goes to an example.com address via the sandbox.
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
  ...readEnv('.env'),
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
  return worked;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const viewer = await signIn(env.DEMO_VIEWER_EMAIL, env.DEMO_VIEWER_PASSWORD);
const manager = await signIn(env.DEMO_MANAGER_EMAIL, env.DEMO_MANAGER_PASSWORD);
const first = async (collectionName) =>
  (await viewer.api.database.find({ collectionName, pageSize: 1 })).list
    ?.items?.[0];
const someTalk = await first('talks');
const someSpeaker = await first('speakers');
if (!someTalk || !someSpeaker)
  throw new Error('No shared demo data: run npm run reset -- --demo');

// what a demo login must never be able to start: an email campaign, an upload
// (a real template, so the refusal is about the right, not a missing template)
const ids = existsSync('setup/ids.local.json')
  ? JSON.parse(readFileSync('setup/ids.local.json', 'utf8'))
  : {};
const campaign = (n) =>
  n.api.notifications.createEmailCampaign({
    campaign: {
      source: 'Email',
      templateId: ids.templates?.talkAccepted ?? 'tmpl_none',
      emails: ['someone@example.com'],
    },
    sendNow: true,
  });
const upload = (n) =>
  n.api.files.requestUploadUrl({
    filesIntegrationId: env.FILES_INTEGRATION_ID ?? 'int_none',
    path: 'slides/demo-check.pdf',
    contentType: 'application/pdf',
  });

// Sign-up is off in the demo (PUBLIC_SIGN_UP=false): nobody makes a login of
// their own, in Norbix itself, until visitors get their own scope.
console.warn('\n— a visitor without a login');
await check(
  'signs up on their own',
  () =>
    new Norbix({ projectId: env.PROJECT_ID }).api.membership.saveEmailUser({
      email: `signup-check-${Date.now()}@example.com`,
      password: `Sc-${Math.random().toString(36).slice(2)}A7!x`,
    }),
  false,
);

console.warn('\n— demo-viewer: reads, changes nothing');
await check(
  'reads talks',
  () => viewer.api.database.find({ collectionName: 'talks', pageSize: 3 }),
  true,
);
await check(
  'adds an attendee',
  () =>
    viewer.api.database.insertOne({
      collectionName: 'attendees',
      document: '{"name":"Viewer Check","email":"viewer.check@example.com"}',
    }),
  false,
);
await check(
  'changes a talk',
  () =>
    viewer.api.database.updateOne({
      collectionName: 'talks',
      id: someTalk._id,
      update: '{"review_note":"viewer was here"}',
    }),
  false,
);
await check(
  'deletes a talk',
  () =>
    viewer.api.database.deleteOne({
      collectionName: 'talks',
      id: someTalk._id,
    }),
  false,
);
await check(
  'answers a review',
  () =>
    viewer.api.code.resumeCodeWorkflowRunByKey({
      id: env.REVIEW_WORKFLOW_ID ?? 'wf_none',
      key: `talk-${someTalk._id}`,
      decision: 'approved',
    }),
  false,
);
await check(
  'lists the users',
  () => viewer.api.membership.getUsers({ pageSize: 5 }),
  false,
);
await check('starts an email campaign', () => campaign(viewer), false);
await check('uploads a file', () => upload(viewer), false);

// Many visitors share this login. The app's sign-out is the SDK's logout(),
// which only forgets the token in that browser: it cannot end other sessions.
await check(
  'stays signed in when another visitor signs out the way the app does',
  async () => {
    const other = await signIn(env.DEMO_VIEWER_EMAIL, env.DEMO_VIEWER_PASSWORD);
    other.logout();
    return viewer.api.database.find({ collectionName: 'talks', pageSize: 1 });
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

console.warn(
  '\n— demo-manager: reads, adds, edits, answers reviews; deletes nothing, sends nothing',
);
await check(
  'reads tickets',
  () => manager.api.database.find({ collectionName: 'tickets', pageSize: 3 }),
  true,
);
let mine = null;
await check(
  'adds an attendee',
  async () => {
    const r = await manager.api.database.insertOne({
      collectionName: 'attendees',
      document:
        '{"name":"Manager Check (demo test)","email":"manager.check@example.com"}',
    });
    mine = r.id;
    return r;
  },
  true,
);
if (mine) {
  await check(
    'edits that attendee',
    () =>
      manager.api.database.updateOne({
        collectionName: 'attendees',
        id: mine,
        update: '{"company":"Demo Test Ltd"}',
      }),
    true,
  );
  await check(
    'deletes that attendee',
    () =>
      manager.api.database.deleteOne({ collectionName: 'attendees', id: mine }),
    false,
  );
}
await check(
  'deletes many attendees by filter',
  () =>
    manager.api.database.deleteMany({
      collectionName: 'attendees',
      filter: '{"name":"Manager Check (demo test)"}',
    }),
  false,
);

// A review the manager may answer: its own throwaway proposal starts the
// workflow "Proposal review", which waits for the organiser or demo-manager.
let talk = null;
await check(
  'sends a proposal (starts the review workflow)',
  async () => {
    const r = await manager.api.database.insertOne({
      collectionName: 'talks',
      document: JSON.stringify({
        title: 'Access check (demo test)',
        abstract: 'A throwaway proposal of npm run test:demo-access.',
        level: 'Beginner',
        track: 'Web',
        speaker: someSpeaker._id,
        speaker_name: 'Access Check',
        speaker_email: 'access.check@example.com',
        status: 'submitted',
      }),
    });
    talk = r.id;
    return r;
  },
  true,
);
if (talk && env.REVIEW_WORKFLOW_ID) {
  // the workflow parks on its wait within a few seconds
  for (let i = 0; i < 15; i += 1) {
    const row = await manager.api.database.findOne({
      collectionName: 'talks',
      id: talk,
    });
    if (row.result?.status === 'in_review') break;
    await wait(1000);
  }
  await check(
    'answers that review (Decline)',
    () =>
      manager.api.code.resumeCodeWorkflowRunByKey({
        id: env.REVIEW_WORKFLOW_ID,
        key: `talk-${talk}`,
        decision: 'rejected',
      }),
    true,
  );
}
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
      roles: ['Speaker'],
    }),
  false,
);
await check('starts an email campaign', () => campaign(manager), false);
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
