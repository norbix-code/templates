// Proves, against the real Norbix project, that the live demo's limits are
// Norbix policies and not hidden buttons: it signs in as the two demo logins
// through the SDK and tries what each may and may not do.
//
//   npm run test:demo-access
//
// Needs PROJECT_ID (.env.local or .env) and DEMO_VIEWER_* / DEMO_MANAGER_*
// (from demo-deploy.env.local or the environment). Without them it says so and
// exits 0 without testing: a skipped run proves nothing.
//
// It changes nothing in the shared demo data: the manager's one allowed write
// sets a field of one invoice to the value it already has. It never sends a
// file in, so it starts no AI reading.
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

const isPermission = (e) =>
  /permission|forbidden|not allowed|denied|403/i.test(
    `${e?.message ?? ''} ${e?.status ?? ''} ${JSON.stringify(e?.responseStatus ?? '')}`,
  );

let failed = 0;
let gaps = 0;
function report(pass, what, result, note) {
  if (!pass) failed += 1;
  console.warn(`${pass ? 'PASS' : 'FAIL'}  ${what}: ${result}  (${note})`);
}
async function check(what, call, shouldWork) {
  try {
    const note = JSON.stringify(await call()).slice(0, 70);
    report(shouldWork, what, 'allowed', note);
  } catch (e) {
    report(!shouldWork, what, 'refused', String(e?.message ?? e).slice(0, 90));
  }
}
/**
 * For a call that fails anyway on made-up input: it passes when Norbix lets
 * the login try (any error but a permission one), or refuses it, as wanted.
 */
async function mayTry(what, call, shouldBeAllowed) {
  try {
    await call();
    report(shouldBeAllowed, what, 'allowed', 'ran');
  } catch (e) {
    const refused = isPermission(e);
    report(
      refused !== shouldBeAllowed,
      what,
      refused ? 'refused' : 'allowed to try',
      String(e?.message ?? e).slice(0, 90),
    );
  }
}
/** A refusal Norbix should give but does not yet: reported, not failed. */
async function gap(what, call) {
  try {
    await call();
    gaps += 1;
    console.warn(`GAP (Norbix)  ${what}: allowed.`);
  } catch (e) {
    console.warn(
      `PASS  ${what}: refused  (${String(e?.message ?? e).slice(0, 90)})`,
    );
  }
}

const viewer = await signIn(env.DEMO_VIEWER_EMAIL, env.DEMO_VIEWER_PASSWORD);
const manager = await signIn(env.DEMO_MANAGER_EMAIL, env.DEMO_MANAGER_PASSWORD);
const first = (
  await viewer.api.database.find({
    collectionName: 'inbox_invoices',
    pageSize: 1,
  })
).list?.items?.[0];
if (!first) throw new Error('No invoice in the shared demo data.');
const someInvoice = first._id;
const fileId = first.file?.[0] ?? 'none';

// What a demo login must never be able to start.
// A campaign Norbix can read (the sandbox integration, one of the project's
// templates) but with no recipients: if Norbix let it through, it would still
// send nothing. A refusal must come from the permission check.
const kept = existsSync('setup/ids.local.json')
  ? JSON.parse(readFileSync('setup/ids.local.json', 'utf8'))
  : {};
const campaign = (n) =>
  n.api.notifications.createEmailCampaign({
    campaign: {
      source: 'Email',
      templateId:
        env.MESSAGE_TEMPLATE_ID ??
        kept.templates?.messageToClient ??
        'tmpl_none',
      integrationId:
        env.EMAIL_INTEGRATION_ID ?? kept.emailIntegrationId ?? 'int_none',
    },
    sendNow: true,
  });
const upload = (n) =>
  n.api.files.requestUploadUrl({
    filesIntegrationId: env.FILES_INTEGRATION_ID ?? 'int_none',
    path: 'invoices/demo-check.pdf',
    contentType: 'application/pdf',
  });
// A new invoice row starts the AI reading (workflow "Invoice inbox").
const newInvoice = (n) =>
  n.api.database.insertOne({
    collectionName: 'inbox_invoices',
    document: JSON.stringify({
      file_name: 'demo-check.pdf',
      file: [fileId],
      status: 'uploaded',
      uploaded_by: n.ownId,
    }),
  });
// Running "Invoice inbox" by hand would also start a reading.
const invokeReading = (n) =>
  n.api.code.invokeCodeWorkflow({
    id: env.INBOX_WORKFLOW_ID ?? 'wf_none',
    payload: { file: [fileId] },
    waitSeconds: 0,
  });
// Mia's answer on a waiting invoice; this key waits for nothing.
const answer = (n) =>
  n.api.code.resumeCodeWorkflowRunByKey({
    id: env.INBOX_WORKFLOW_ID ?? 'wf_none',
    key: 'invoice-000000000000000000000000',
    decision: 'approved',
  });

console.warn('\n— demo-viewer: reads, changes nothing');
await check(
  'reads invoices',
  () =>
    viewer.api.database.find({ collectionName: 'inbox_invoices', pageSize: 3 }),
  true,
);
await check(
  'reads the clients list',
  () =>
    viewer.api.database.find({ collectionName: 'office_clients', pageSize: 3 }),
  true,
);
await check(
  'sends an invoice in (an AI reading)',
  () => newInvoice(viewer),
  false,
);
await check(
  'writes on an invoice',
  () =>
    viewer.api.database.updateOne({
      collectionName: 'inbox_invoices',
      id: someInvoice,
      update: '{"problem_detail":"viewer was here"}',
    }),
  false,
);
await check(
  'deletes an invoice',
  () =>
    viewer.api.database.deleteOne({
      collectionName: 'inbox_invoices',
      id: someInvoice,
    }),
  false,
);
await mayTry("answers Mia's waiting invoice", () => answer(viewer), false);
await mayTry('runs the AI reading by hand', () => invokeReading(viewer), false);
await check(
  'lists the users',
  () => viewer.api.membership.getUsers({ pageSize: 5 }),
  false,
);
await mayTry('sends an email', () => campaign(viewer), false);
await mayTry('uploads a file', () => upload(viewer), false);
await check(
  'stays signed in when another visitor signs out the way the app does',
  async () => {
    const other = await signIn(env.DEMO_VIEWER_EMAIL, env.DEMO_VIEWER_PASSWORD);
    other.logout();
    return viewer.api.database.find({
      collectionName: 'inbox_invoices',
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
  '\n— demo-manager: works as Mia; deletes, uploads, invites and lists nothing',
);
await check(
  'reads invoices',
  () =>
    manager.api.database.find({
      collectionName: 'inbox_invoices',
      pageSize: 3,
    }),
  true,
);
await check(
  'writes on an invoice (a field set to the value it has)',
  () =>
    manager.api.database.updateOne({
      collectionName: 'inbox_invoices',
      id: someInvoice,
      update: JSON.stringify({ file_name: first.file_name }),
    }),
  true,
);
// Answering a waiting run needs `code:execute`, which also starts a workflow by
// hand; so the manager's Approve / Send back goes through app/api/decide and
// its own login may do neither.
await mayTry("answers Mia's waiting invoice", () => answer(manager), false);
await check(
  'sends an invoice in (an AI reading)',
  () => newInvoice(manager),
  false,
);
await mayTry(
  'runs the AI reading by hand',
  () => invokeReading(manager),
  false,
);
await check(
  'deletes an invoice',
  () =>
    manager.api.database.deleteOne({
      collectionName: 'inbox_invoices',
      id: someInvoice,
    }),
  false,
);
await check(
  'deletes many invoices by filter',
  () =>
    manager.api.database.deleteMany({
      collectionName: 'inbox_invoices',
      filter: '{"file_name":"demo-check.pdf"}',
    }),
  false,
);
await check(
  'adds a client',
  () =>
    manager.api.database.insertOne({
      collectionName: 'office_clients',
      document: '{"name":"Demo Check","email":"check@example.com"}',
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
await mayTry('sends an email', () => campaign(manager), false);
await mayTry('uploads a file', () => upload(manager), false);
await check(
  'changes its own profile',
  () =>
    manager.api.membership.updateUser({
      id: manager.ownId,
      userGeneralInfo: { displayName: 'Changed by a visitor' },
    }),
  false,
);

// Last, because if Norbix allows it, every session of this login ends.
// Same password as new: nothing else changes.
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
