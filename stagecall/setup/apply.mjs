// npm run setup: applies setup/norbix to your Norbix project with the Norbix CLI.
//
//   npm run setup                       everything below, in order
//   npm run setup -- --dry-run          read only: prints what it would change
//   npm run setup -- --only workflows   some steps only (comma list; names below)
//   npm run setup -- --bucket my-bucket --aws-profile my-aws [--aws-region us-east-1]
//                                       slides storage: an S3 bucket you own, connected keyless
//   npm run setup -- --sendgrid-from you@example.com [--sendgrid-name "My conference"]
//                                       also a SendGrid integration, with a placeholder key
//   npm run setup -- --with-payments    also publish "Ticket paid" (after Stripe test mode is connected)
//
// Safe to run again: every step reads what is there first (the id saved last
// time, else by name) and only changes what differs from the files. It prints
// each change. The ids go to setup/ids.local.json and the env file
// (.env.local or .env), both git-ignored.
//
// The project comes from PROJECT_ID (and NORBIX_CLI_PROFILE, NORBIX_REGION) in
// your env file. Nothing here sends a real email or takes a payment.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DEFINITION,
  ENV_FILE,
  NorbixError,
  covers,
  fillPlaceholders,
  findNamed,
  firstId,
  idOf,
  itemsOf,
  loadIds,
  norbix,
  norbixText,
  readJson,
  readText,
  readYaml,
  required,
  saveIds,
  setIn,
  settings,
  writeEnv,
} from './lib/norbix.mjs';

const argv = process.argv.slice(2);
const flag = (name) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const DRY = argv.includes('--dry-run');
const ONLY = flag('only')?.split(',');
const WITH_PAYMENTS = argv.includes('--with-payments');

const PROJECT_ID = required(
  'PROJECT_ID',
  `put your project id in ${ENV_FILE}, see .env.example`,
);
const project = readJson('project.json');
const APP_URL = (settings.APP_URL || project.portalUrl).replace(/\/$/, '');
// Files the CLI reads (filled workflows, schema parts): outside the repo.
const TMP = mkdtempSync(path.join(os.tmpdir(), 'stagecall-setup-'));
const ids = loadIds();
if (ids.projectId && ids.projectId !== PROJECT_ID) {
  console.error(
    `setup/ids.local.json is for ${ids.projectId}, not ${PROJECT_ID}. Move it away to set up another project.`,
  );
  process.exit(2);
}

let changes = 0;
const waiting = [];

/** One change to the project: printed, counted, and skipped in a dry run. */
function change(what, run) {
  changes += 1;
  console.log(`  ${DRY ? 'would' : 'change:'} ${what}`);
  return DRY ? undefined : run();
}
const same = (what) => console.log(`  same: ${what}`);
function keep(key, value) {
  if (!value) return;
  setIn(ids, key, value);
  if (!DRY) saveIds(ids);
}
const tmpFile = (name, value) => {
  const file = path.join(TMP, name);
  writeFileSync(
    file,
    typeof value === 'string' ? value : JSON.stringify(value),
  );
  return file;
};

/** What `norbix ai context` says about this project (modules, admin URL). */
function contextOfProject() {
  const text = norbixText('ai', 'context');
  const start = text.indexOf(`(${PROJECT_ID})`);
  const block =
    start >= 0 ? text.slice(start, text.indexOf('\n## ', start + 1) >>> 0) : '';
  const line = (label) =>
    block.match(new RegExp(`- ${label}: (.*)`))?.[1] ?? '';
  return {
    modules: line('enabled modules').toLowerCase().split(', '),
    adminUrl: line('Admin Portal').replace(/\/$/, ''),
    account: text.match(/account (acc_\w+)/)?.[1],
  };
}

// ── the steps ────────────────────────────────────────────────────────────────

function modules() {
  const on = contextOfProject().modules;
  const name = (m) => ({ logs: 'logging', workflows: 'code' })[m] ?? m;
  for (const module of project.modules) {
    if (on.includes(name(module))) same(`module ${module} on`);
    else
      change(`turn module ${module} on`, () => {
        try {
          norbix('module', 'enable', module, '--yes');
        } catch (e) {
          if (!/already/i.test(e.message)) throw e;
        }
      });
  }
}

function brand() {
  const branding = norbix('project', 'public-config').branding ?? {};
  const { main, accent } = project.brand;
  if (
    branding.mainColor?.toUpperCase() === main &&
    branding.accentColor?.toUpperCase() === accent
  )
    same(`brand ${main} / ${accent}`);
  else
    change(`brand colours ${main} / ${accent}`, () =>
      norbix('project', 'set-colors', '--main', main, '--accent', accent),
    );

  // More addresses the app runs at (e.g. the hosted demo): allowed origins.
  const extra = (settings.EXTRA_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  if (extra.length) {
    const live = JSON.stringify(norbix('project', 'cors'));
    for (const origin of extra) {
      if (live.includes(origin)) same(`allowed origin ${origin}`);
      else
        change(`allowed origin ${origin}`, () =>
          norbix('project', 'cors', 'add', origin),
        );
    }
  }

  if (contextOfProject().adminUrl === APP_URL) same(`app address ${APP_URL}`);
  else
    change(`app address (links in emails, allowed origin) ${APP_URL}`, () =>
      norbix('project', 'admin-portal', 'set-url', APP_URL),
    );
}

function messaging() {
  const list = norbix('email', 'integrations');
  const sandbox = itemsOf(list).find((i) =>
    /^(Fake|Sandbox)$/.test(i.emailProvider ?? i.provider ?? ''),
  );
  let id = sandbox && idOf(sandbox, 'int_');
  if (!id)
    id = change('email: sandbox integration "Test Me"', () =>
      firstId(
        norbix('email', 'integration', 'save', '--provider', 'Sandbox'),
        'int_',
      ),
    );
  else same('email: sandbox "Test Me"');
  if (id && list.defaultIntegrationId === id)
    same('email: the sandbox is the default');
  else if (id || DRY)
    change('email: make the sandbox the default', () =>
      norbix('email', 'integration', 'default', id),
    );
  keep('emailIntegrationId', id);

  const from = flag('sendgrid-from') || settings.SENDGRID_FROM;
  const sendgrid = findNamed(list, 'SendGrid');
  if (sendgrid) {
    // Never written again: the real key you put in Norbix Cloud stays.
    same('SendGrid integration (its key is yours to put in Norbix Cloud)');
    keep('sendgridIntegrationId', idOf(sendgrid, 'int_'));
  } else if (from) {
    const name = flag('sendgrid-name') || settings.SENDGRID_NAME || 'Stagecall';
    const answer = change(
      `SendGrid integration, sender ${name} <${from}>, placeholder key, switched off`,
      () =>
        norbix(
          'email',
          'integration',
          'save',
          '--provider',
          'SendGrid',
          '--name',
          'SendGrid',
          '--from',
          from,
          '--sender-name',
          name,
          '--disabled',
          '--config',
          JSON.stringify({ apiKey: 'SG.placeholder-replace-me' }),
        ),
    );
    keep('sendgridIntegrationId', answer && firstId(answer, 'int_'));
  }
}

function files() {
  const list = norbix('files', 'integrations');
  if (list.defaultIntegrationId) {
    const name = itemsOf(list).find(
      (i) => idOf(i, 'int_') === list.defaultIntegrationId,
    )?.integrationName;
    same(`slides storage "${name}" is the default`);
    keep('filesIntegrationId', list.defaultIntegrationId);
    return;
  }
  const bucket = flag('bucket') || settings.FILES_BUCKET;
  if (!bucket) {
    waiting.push(
      'No storage for the slides yet: run `npm run setup -- --only files --bucket <your S3 bucket> --aws-profile <profile>` (setup/README.md, step 5), or connect one in Norbix Cloud → Files and make it the default.',
    );
    return;
  }
  change(
    `slides storage: S3 bucket ${bucket}, keyless (a CloudFormation role only this integration may use), CORS for ${APP_URL}`,
    () => {
      const awsProfile =
        flag('aws-profile') || settings.AWS_PROFILE || 'default';
      const awsRegion =
        flag('aws-region') || settings.AWS_REGION || 'us-east-1';
      const integration = firstId(
        norbix('integrations', 'keyless-setup', 'files', 'aws'),
        'int_',
      );
      const template = norbixText(
        'integrations',
        'keyless-setup',
        'files',
        'aws',
        '--integration-id',
        integration,
        '--template',
        'cloudformation',
      );
      const file = tmpFile('files-role.cloudformation.yaml', template);
      const aws = (...a) => {
        const r = spawnSync(
          'aws',
          ['--profile', awsProfile, '--region', awsRegion, ...a],
          { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
        );
        if (r.status !== 0)
          throw new Error(`aws ${a.slice(0, 2).join(' ')} failed`);
        return r.stdout.trim();
      };
      // The browser uploads the slides straight to the bucket: allow the app's address.
      aws(
        's3api',
        'put-bucket-cors',
        '--bucket',
        bucket,
        '--cors-configuration',
        JSON.stringify({
          CORSRules: [
            {
              AllowedHeaders: ['*'],
              AllowedMethods: ['PUT', 'GET'],
              AllowedOrigins: [APP_URL],
              ExposeHeaders: ['ETag'],
              MaxAgeSeconds: 3000,
            },
          ],
        }),
      );
      const stack = `norbix-files-${bucket}`.slice(0, 128);
      const hasProvider = aws(
        'iam',
        'list-open-id-connect-providers',
        '--output',
        'text',
      ).includes('hub.norbix.ai/oidc');
      aws(
        'cloudformation',
        'deploy',
        '--stack-name',
        stack,
        '--template-file',
        file,
        '--capabilities',
        'CAPABILITY_NAMED_IAM',
        '--parameter-overrides',
        `Bucket=${bucket}`,
        'Prefix=',
        `CreateOidcProvider=${!hasProvider}`,
      );
      const role = aws(
        'cloudformation',
        'describe-stacks',
        '--stack-name',
        stack,
        '--query',
        "Stacks[0].Outputs[?OutputKey=='RoleArn'].OutputValue",
        '--output',
        'text',
      );
      norbix(
        'files',
        'integration',
        'save',
        '--provider',
        'AwsS3',
        '--id',
        integration,
        '--name',
        'Slides',
        '--config',
        JSON.stringify({
          bucketName: bucket,
          region: awsRegion,
          roleArn: role,
        }),
      );
      norbix('files', 'integration', 'default', integration);
      norbix('files', 'integration', 'test', integration);
      keep('filesIntegrationId', integration);
    },
  );
}

// In this order: a reference field points to a collection that must exist
// (the files name it: "collectionId": "rooms").
const COLLECTIONS = [
  'rooms',
  'speakers',
  'slots',
  'talks',
  'attendees',
  'tickets',
];

function collections() {
  const list = norbix('db', 'schemas');
  for (const name of COLLECTIONS) {
    const { workflow: def, missing } = fillPlaceholders(
      readJson(`schemas/${name}.json`),
      ids,
    );
    if (missing.length && !DRY)
      throw new Error(`${name}: no id for ${missing}`);
    const found =
      itemsOf(list).find((s) => idOf(s, 'sch_') === ids.collections?.[name]) ??
      findNamed(list, name);
    let id = found && idOf(found, 'sch_');
    if (!id) {
      id = change(`collection ${name} (new, published)`, () => {
        const made = firstId(
          norbix(
            'db',
            'schema',
            'create',
            '--name',
            name,
            '--file',
            tmpFile(`${name}.schema.json`, def.schema),
            '--ui-file',
            tmpFile(`${name}.form.json`, def.form),
          ),
          'sch_',
        );
        norbix('db', 'schema', 'publish', made, '--yes');
        return made;
      });
    } else {
      const live = norbix('db', 'schema', id).item ?? {};
      const liveSchema = JSON.parse(live.dataSchema?.json ?? '{}');
      const liveForm = JSON.parse(live.visualSchema?.json ?? '{}');
      if (covers(liveSchema, def.schema) && covers(liveForm, def.form))
        same(`collection ${name}`);
      else
        change(`collection ${name}: a new version from the file`, () => {
          norbix(
            'db',
            'schema',
            'update',
            id,
            '--file',
            tmpFile(`${name}.schema.json`, def.schema),
            '--ui-file',
            tmpFile(`${name}.form.json`, def.form),
          );
          norbix('db', 'schema', 'publish', id, '--yes');
        });
    }
    keep(`collections.${name}`, id);
    if (!id) continue;

    // Own records (a speaker's own talks, an attendee's own ticket).
    const settingsLive = norbix('db', 'schema', 'settings', id);
    const s = settingsLive.settings ?? settingsLive.item ?? settingsLive;
    if (
      !!s.hasRecordOwner === def.settings.hasRecordOwner &&
      !!s.endUserOwnRecords === def.settings.endUserOwnRecords
    )
      same(
        `${name}: own records ${def.settings.endUserOwnRecords ? 'on' : 'off'}`,
      );
    else
      change(
        `${name}: own records ${def.settings.endUserOwnRecords ? 'on' : 'off'}`,
        () =>
          norbix(
            'db',
            'schema',
            'settings',
            'set',
            id,
            '--record-owner',
            String(def.settings.hasRecordOwner),
            '--own-records',
            String(def.settings.endUserOwnRecords),
          ),
      );

    // The list columns in Norbix Cloud.
    const listLive = JSON.stringify(
      norbix('db', 'schema', 'list-settings', id),
    );
    if (def.list.columns.every((c) => listLive.includes(`"${c}"`)))
      same(`${name}: list columns`);
    else
      change(`${name}: list columns ${def.list.columns.join(', ')}`, () =>
        norbix(
          'db',
          'schema',
          'list-settings',
          'set',
          id,
          '--columns',
          def.list.columns.join(','),
          '--primary',
          def.list.primary,
        ),
      );
  }
}

const ROLES = [
  ['organiser', 'organiserRoleId'],
  ['speaker', 'speakerRoleId'],
  ['attendee', 'attendeeRoleId'],
  ['automation', 'automationRoleId'],
  // The live demo (stagecall.norbix.io): two shared logins and the nightly reset.
  ['demo-viewer', 'demoViewerRoleId'],
  ['demo-manager', 'demoManagerRoleId'],
  ['demo-reset', 'demoResetRoleId'],
];

/** Where each service user's id is kept (the role file's "identity"). */
const IDENTITY_KEY = {
  automation: 'automationUserId',
  'demo-reset': 'demoResetUserId',
};

function roles() {
  const account = ids.accountId ?? contextOfProject().account;
  keep('accountId', account);
  let policies = norbix('users', 'policies');
  const roleList = norbix('users', 'roles');
  for (const [file, key] of ROLES) {
    const def = readJson(`roles/${file}.json`);
    const document = JSON.stringify(def.policy.document)
      .replaceAll('{account}', account ?? '{account}')
      .replaceAll('{project}', PROJECT_ID);
    const found = findNamed(policies, def.policy.name);
    let policy = found && idOf(found, 'pol_');
    if (policy) {
      const live = norbix('users', 'policies', policy);
      const livePerms = (live.policy ?? live.item ?? live).permissions ?? [];
      const strip = (p) => ({
        sid: p.sid,
        effect: p.effect,
        actions: p.actions,
        resources: p.resources,
      });
      if (
        JSON.stringify(livePerms.map(strip)) ===
        JSON.stringify(JSON.parse(document).permissions.map(strip))
      )
        same(`policy ${def.policy.name}`);
      else
        change(`policy ${def.policy.name}: permissions from the file`, () =>
          norbix(
            'users',
            'policies',
            'update',
            policy,
            '--document',
            JSON.stringify({ ...JSON.parse(document), pid: policy }),
          ),
        );
    } else {
      policy = change(`policy ${def.policy.name}`, () =>
        firstId(
          norbix(
            'users',
            'policies',
            'create',
            '--name',
            def.policy.name,
            '--description',
            def.policy.description,
            '--document',
            document,
          ),
          'pol_',
        ),
      );
      // Speaker and Attendee share "Programme read": the second finds it.
      if (!DRY) policies = norbix('users', 'policies');
    }
    const role = findNamed(roleList, def.role);
    let roleId = role && idOf(role, '_nr_');
    if (roleId) same(`role ${def.role}`);
    else
      roleId = change(`role ${def.role}`, () =>
        firstId(
          norbix(
            'users',
            'roles',
            'create',
            '--name',
            def.role,
            '--description',
            def.description,
            '--policy',
            policy,
          ),
          '_nr_',
        ),
      );
    keep(key, roleId);

    if (def.identity) {
      const identity = norbix('identities', 'list').identities?.find(
        (i) => i.name === def.identity,
      );
      if (identity) same(`service user "${def.identity}"`);
      keep(
        IDENTITY_KEY[file],
        identity?.id ??
          change(`service user "${def.identity}"`, () =>
            firstId(
              norbix(
                'identities',
                'create',
                '--name',
                def.identity,
                '--role',
                def.role,
              ),
              'usr_',
            ),
          ),
      );
    }
  }
}

function signUp() {
  const live = norbix('membership', 'settings', 'authorization').result ?? {};
  // PUBLIC_SIGN_UP=false (the hosted live demo): nobody signs up on their
  // own, in Norbix itself, until visitors get their own scope.
  const want =
    settings.PUBLIC_SIGN_UP === 'false'
      ? { ...project.signUp, inviteOnly: true, anyoneCanSignUp: false }
      : project.signUp;
  const lower = (list) => (list ?? []).map((r) => r.toLowerCase()).sort();
  if (
    live.inviteOnly === want.inviteOnly &&
    live.allowAnyoneToSignUp === want.anyoneCanSignUp &&
    JSON.stringify(lower(live.defaultRoles)) ===
      JSON.stringify(lower(want.defaultRoles)) &&
    JSON.stringify(lower(live.allowedRegistrationRoles)) ===
      JSON.stringify(lower(want.registrationRoles))
  )
    same(
      want.anyoneCanSignUp
        ? 'sign-up: anyone, as Attendee; Speaker allowed on invitations'
        : 'sign-up: off (invitations only)',
    );
  else
    change(
      `sign-up: ${want.anyoneCanSignUp ? 'anyone' : 'off (invitations only)'}, default roles ${want.defaultRoles.join(' + ')}; registration roles ${want.registrationRoles.join(' + ')}`,
      () =>
        norbix(
          'membership',
          'settings',
          'authorization',
          'set',
          '--invite-only',
          String(want.inviteOnly),
          '--anyone-can-sign-up',
          String(want.anyoneCanSignUp),
          ...want.defaultRoles.flatMap((r) => ['--default-role', r]),
          ...want.registrationRoles.flatMap((r) => ['--registration-role', r]),
        ),
    );
  if (!live.emailPreferences?.invitationViaEmail?.sendEmail)
    waiting.push(
      'The invitation email is off: Norbix Cloud → Membership → Authorization → "Invitation" email on (the CLI cannot switch it). Without it an invited speaker gets no email.',
    );
}

function templates() {
  const manifest = readJson('templates/templates.json');
  const list = norbix('email', 'templates');
  for (const [key, t] of Object.entries(manifest)) {
    const found =
      itemsOf(list).find((x) => idOf(x, 'tmpl_') === ids.templates?.[key]) ??
      findNamed(list, t.name);
    const id = found && idOf(found, 'tmpl_');
    const content = {
      subject: t.subject,
      body: readText(`templates/${t.file}`),
    };
    if (id) {
      const live = norbix('email', 'template', id).item ?? {};
      const liveContent =
        live.translations?.find((x) => x.language === 'en')?.content ?? {};
      // Norbix re-indents the MJML it stores: compare the text, not the spaces.
      const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
      const fits = Object.entries(content).every(
        ([k, v]) =>
          flat(liveContent[k]?.code ?? liveContent[k] ?? '') === flat(v),
      );
      if (fits && (live.description ?? '') === t.description) {
        same(`email template "${t.name}"`);
        keep(`templates.${key}`, id);
        continue;
      }
    }
    const answer = change(
      `email template "${t.name}"${id ? ' (text from the file)' : ''}`,
      () =>
        norbix(
          'email',
          'template',
          ...(id ? ['update', id] : ['create']),
          '--name',
          t.name,
          '--description',
          t.description,
          '--subject',
          t.subject,
          '--body-file',
          path.join(DEFINITION, 'templates', t.file),
          ...(id ? [] : ['--channel', 'Transactional', '--engine', 'Mjml']),
        ),
    );
    keep(`templates.${key}`, id ?? (answer && firstId(answer, 'tmpl_')));
  }
}

function webhooks() {
  const def = readJson('webhooks/volunteers-chat.json');
  const url = settings[def.endpointFrom];
  const integration = norbix('webhooks', 'show').item ?? {};
  const found =
    integration.destinations?.find(
      (d) => d.viewId === ids.volunteerChatDestinationId,
    ) ?? integration.destinations?.find((d) => d.destinationName === def.name);
  if (!url) {
    if (found) keep('volunteerChatDestinationId', found.viewId);
    else
      waiting.push(
        `No webhook address yet: put ${def.endpointFrom} in ${ENV_FILE} (your chat's incoming webhook, or a test endpoint) and run \`npm run setup -- --only webhooks,workflows\`.`,
      );
    return;
  }
  if (
    found &&
    found.destinationName === def.name &&
    found.endpointUrl === url &&
    JSON.stringify(found.selectedEvents) === JSON.stringify(def.events) &&
    found.isEnabled
  ) {
    same(`webhook destination "${def.name}"`);
    keep('volunteerChatDestinationId', found.viewId);
    return;
  }
  const answer = change(
    `webhook destination "${def.name}" → ${new URL(url).host}, event ${def.events.join(', ')}`,
    () =>
      norbix(
        'hub',
        'webhooks',
        'saveWebhookDestination',
        '--yes',
        '--body',
        JSON.stringify({
          ...(found ? { destinationId: found.viewId } : {}),
          destinationName: def.name,
          endpointUrl: url,
          selectedEvents: def.events,
          isEnabled: true,
        }),
      ),
  );
  keep(
    'volunteerChatDestinationId',
    found?.viewId ??
      answer?.destinationId ??
      (answer && firstId(answer, 'whd_')),
  );
}

// In this order: "Room plans" starts "Room plan email" by its id.
const WORKFLOWS = [
  ['proposalReview', 'proposal-review.yaml'],
  ['talkMoved', 'talk-moved.yaml'],
  ['ticketSold', 'ticket-sold.yaml'],
  ['roomPlanEmail', 'room-plan-email.yaml'],
  ['roomPlans', 'room-plans.yaml'],
  ['ticketPaid', 'ticket-paid.yaml'],
];

function workflows() {
  if (!ids.organiserUserId && settings.ORGANISER_USER_ID)
    keep('organiserUserId', settings.ORGANISER_USER_ID);
  const list = norbix('code', 'workflows', 'list');
  for (const [key, file] of WORKFLOWS) {
    const { workflow, missing } = fillPlaceholders(
      readYaml(`workflows/${file}`),
      ids,
    );
    if (key === 'ticketPaid' && !WITH_PAYMENTS) {
      console.log(
        '  later: Ticket paid (publish with --with-payments once Stripe test mode is connected)',
      );
      continue;
    }
    if (missing.length) {
      const why = missing.includes('organiserUserId')
        ? 'the organiser who reviews proposals does not exist yet: `npm run seed -- --users` (or ORGANISER_USER_ID in your env file), then `npm run setup -- --only workflows`'
        : `missing ids: ${missing.join(', ')} (run the earlier steps first)`;
      waiting.push(`Workflow "${workflow.name}" waits: ${why}.`);
      console.log(`  waits: ${workflow.name} (${missing.join(', ')})`);
      continue;
    }
    // The id saved last time first; else an enabled one of that name.
    const named = itemsOf(list).filter((w) => w.name === workflow.name);
    const found =
      named.find((w) => idOf(w, 'wf_') === ids.workflows?.[key]) ??
      named.find((w) => w.isEnabled) ??
      named[0];
    const id = found && idOf(found, 'wf_');
    if (id) {
      const live = norbix('code', 'workflows', 'get', id).workflow ?? {};
      const { schemaVersion: _s, ...mine } = workflow;
      if (
        live.isPublished &&
        !live.hasDraft &&
        live.isEnabled &&
        covers(live.definition, mine)
      ) {
        same(`workflow ${workflow.name}`);
        keep(`workflows.${key}`, id);
        continue;
      }
      workflow.workflowId = id;
    }
    const file_ = tmpFile(
      `${key}.workflow.json`,
      JSON.stringify(workflow, null, 2),
    );
    const check = (() => {
      try {
        return norbix('code', 'workflows', 'validate', '--file', file_);
      } catch (e) {
        if (e instanceof NorbixError)
          return { errors: e.errors.length ? e.errors : [e] };
        throw e;
      }
    })();
    const problems = (check.errors ?? check.result?.errors ?? []).filter(
      (p) => (p.severity ?? 'error') !== 'warning',
    );
    if (problems.length && !DRY)
      throw new Error(`${file}: ${problems.map((p) => p.message).join('; ')}`);
    const saved = change(
      `workflow ${workflow.name}: save, publish, switch on`,
      () => {
        const wid =
          id ??
          firstId(norbix('code', 'workflows', 'save', '--file', file_), 'wf_');
        if (id) norbix('code', 'workflows', 'save', '--file', file_);
        norbix('code', 'workflows', 'publish', wid, '--yes');
        try {
          norbix('code', 'workflows', 'enable', wid);
        } catch (e) {
          if (!/already/i.test(e.message)) throw e;
        }
        return wid;
      },
    );
    keep(`workflows.${key}`, id ?? saved);
  }
}

function scheduler() {
  const def = readJson('scheduler/room-plans.json');
  const workflow = ids.workflows?.roomPlans;
  if (!workflow || !ids.automationUserId) {
    waiting.push(
      `The Scheduler task "${def.name}" waits for the workflow "${def.workflow}".`,
    );
    return;
  }
  const found =
    itemsOf(norbix('scheduler', 'list')).find(
      (t) => idOf(t, 'tsk_') === ids.schedulerTaskId,
    ) ?? findNamed(norbix('scheduler', 'list'), def.name);
  const id = found && idOf(found, 'tsk_');
  if (id) {
    const live = norbix('scheduler', 'get', id).item ?? {};
    const payload = JSON.parse(live.payloadJson ?? '{}');
    const fits =
      live.cron === def.cron &&
      live.description === def.description &&
      live.isEnabled &&
      live.executionIdentityId === ids.automationUserId &&
      payload.workflowRef === workflow;
    if (fits) {
      same(`scheduled task ${def.name} (${def.cron})`);
      keep('schedulerTaskId', id);
      return;
    }
  }
  const answer = change(`scheduled task ${def.name} (${def.cron} UTC)`, () =>
    norbix(
      'scheduler',
      'save',
      'workflow',
      '--name',
      def.name,
      '--description',
      def.description,
      '--cron',
      def.cron,
      '--workflow',
      workflow,
      ...Object.entries(def.payload).flatMap(([k, v]) => [
        '--payload',
        `${k}=${v}`,
      ]),
      '--execution-identity',
      ids.automationUserId,
      '--initiator',
      ids.automationUserId,
      '--enabled',
      '--yes',
      ...(id ? ['--id', id] : []),
    ),
  );
  keep('schedulerTaskId', id ?? (answer && firstId(answer, 'tsk_')));
}

const STEPS = {
  modules,
  brand,
  messaging,
  files,
  collections,
  roles,
  signUp,
  templates,
  webhooks,
  workflows,
  scheduler,
};

// ── run ──────────────────────────────────────────────────────────────────────

console.log(
  `Norbix setup for ${PROJECT_ID}${DRY ? ' (dry run: nothing is changed)' : ''}`,
);
keep('projectId', PROJECT_ID);
for (const [name, step] of Object.entries(STEPS)) {
  if (ONLY && !ONLY.includes(name)) continue;
  console.log(`\n▸ ${name}`);
  step();
}

const envValues = {
  FILES_INTEGRATION_ID: ids.filesIntegrationId,
  REVIEW_WORKFLOW_ID: ids.workflows?.proposalReview,
  ORGANISER_ROLE_ID: ids.organiserRoleId,
  SPEAKER_ROLE_ID: ids.speakerRoleId,
  DEMO_VIEWER_ROLE_ID: ids.demoViewerRoleId,
  DEMO_MANAGER_ROLE_ID: ids.demoManagerRoleId,
};
const envChanged = Object.entries(envValues).filter(
  ([k, v]) => v && settings[k] !== v,
);
if (envChanged.length)
  change(`${ENV_FILE}: ${envChanged.map(([k]) => k).join(', ')}`, () =>
    writeEnv(Object.fromEntries(envChanged)),
  );

console.log(
  `\n${changes === 0 ? 'Nothing to change: the project matches setup/norbix.' : `${changes} change${changes === 1 ? '' : 's'}${DRY ? ' to make' : ' made'}.`}`,
);
if (!settings.API_KEY)
  waiting.push(
    `API_KEY is not in ${ENV_FILE}: the app needs the Admin Portal service user's key (setup/README.md, step 7).`,
  );
if (!settings.TICKET_PAYMENT_LINK)
  waiting.push(
    'Card payment is off (no TICKET_PAYMENT_LINK): tickets can be reserved, not paid. Stripe test mode: setup/README.md, step 8.',
  );
if (waiting.length)
  console.log(
    '\nWaiting on you:\n' + waiting.map((w) => `  - ${w}`).join('\n'),
  );
