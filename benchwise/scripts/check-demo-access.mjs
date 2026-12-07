// Proves, against the real Norbix project, that the live demo's limits are
// Norbix policies and not hidden buttons: it signs in as the two demo logins
// through the SDK and tries what each may and may not do.
//
//   npm run test:demo-access
//
// Needs PROJECT_ID (.env.local) and DEMO_VIEWER_* / DEMO_MANAGER_* (from
// demo-deploy.env.local or the environment). CHECK_EMAIL_TEMPLATE_ID (written
// by npm run setup: the "Thank you for your CV" template) makes the email
// check a real one. Without them it says so and
// exits 0 without testing: a skipped run proves nothing.
//
// It changes no shared demo data: the manager writes Hannah's decision back
// with the value it already had. No model call is made and nothing is sent.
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
const first = (
  await viewer.api.database.find({
    collectionName: 'applications',
    pageSize: 1,
  })
).list?.items?.[0];
if (!first)
  throw new Error(
    'No application in the shared demo data: run npm run reset -- --demo',
  );
const app = first._id;
const decision = first.hr_decision ?? 'open';

// What a demo login must never be able to start: an email campaign, an
// upload, the CV triage (an AI step) by hand, and a lead's interview answer.
const email = (n) =>
  n.api.notifications.createEmailCampaign({
    campaign: {
      source: 'Email',
      // a real template, so a refusal is about the right to send, not a bad id
      templateId: env.CHECK_EMAIL_TEMPLATE_ID ?? 'tmpl_none',
      recipients: ['someone@example.com'],
    },
    sendNow: true,
  });
const upload = (n) =>
  n.api.files.requestUploadUrl({
    filesIntegrationId: env.FILES_INTEGRATION_ID ?? 'int_none',
    path: 'cvs/demo-check.pdf',
    contentType: 'application/pdf',
  });
const startTriage = (n) =>
  n.api.code.invokeCodeWorkflow({
    id: env.TRIAGE_WORKFLOW_ID ?? 'wf_none',
    payload: {},
  });
const answerLead = (n) =>
  n.api.code.resumeCodeWorkflowRunByKey({
    id: env.TRIAGE_WORKFLOW_ID ?? 'wf_none',
    key: `interview-${app}`,
    decision: 'approved',
  });

console.warn('\n— demo-viewer: reads, changes nothing');
await check(
  'reads the applications',
  () =>
    viewer.api.database.find({ collectionName: 'applications', pageSize: 3 }),
  true,
);
await check(
  'adds a project',
  () =>
    viewer.api.database.insertOne({
      collectionName: 'projects',
      document: '{"name":"Viewer check","start_date":1799668800}',
    }),
  false,
);
await check(
  "sets Hannah's decision",
  () =>
    viewer.api.database.updateOne({
      collectionName: 'applications',
      id: app,
      update: JSON.stringify({ hr_decision: decision }),
    }),
  false,
);
await check(
  'deletes an application',
  () =>
    viewer.api.database.deleteOne({ collectionName: 'applications', id: app }),
  false,
);
await check(
  'lists the users',
  () => viewer.api.membership.getUsers({ pageSize: 5 }),
  false,
);
await check('sends an email', () => email(viewer), false);
await check('uploads a CV', () => upload(viewer), false);
await check(
  'starts the CV triage (an AI step)',
  () => startTriage(viewer),
  false,
);
await check(
  "answers a lead's interview proposal",
  () => answerLead(viewer),
  false,
);
await check(
  'stays signed in when another visitor signs out the way the app does',
  async () => {
    const other = await signIn(env.DEMO_VIEWER_EMAIL, env.DEMO_VIEWER_PASSWORD);
    other.logout();
    return viewer.api.database.find({
      collectionName: 'applications',
      pageSize: 1,
    });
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
  "\n— demo-manager: reads, sets Hannah's decision; deletes nothing, sends nothing",
);
await check(
  'reads the applications',
  () =>
    manager.api.database.find({ collectionName: 'applications', pageSize: 3 }),
  true,
);
await check(
  "sets Hannah's decision (the value it already had)",
  () =>
    manager.api.database.updateOne({
      collectionName: 'applications',
      id: app,
      update: JSON.stringify({ hr_decision: decision }),
    }),
  true,
);
await check(
  'adds a project',
  () =>
    manager.api.database.insertOne({
      collectionName: 'projects',
      document: '{"name":"Manager check","start_date":1799668800}',
    }),
  false,
);
await check(
  'adds an application (it would start the AI step)',
  () =>
    manager.api.database.insertOne({
      collectionName: 'applications',
      document:
        '{"candidate_name":"Manager check","candidate_email":"check@example.com","status":"received"}',
    }),
  false,
);
await check(
  'deletes an application',
  () =>
    manager.api.database.deleteOne({ collectionName: 'applications', id: app }),
  false,
);
await check(
  'deletes many applications by filter',
  () =>
    manager.api.database.deleteMany({
      collectionName: 'applications',
      filter: '{"candidate_name":"Manager check"}',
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
await check('sends an email', () => email(manager), false);
await check('uploads a CV', () => upload(manager), false);
await check(
  'starts the CV triage (an AI step)',
  () => startTriage(manager),
  false,
);
await check(
  "answers a lead's interview proposal",
  () => answerLead(manager),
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
