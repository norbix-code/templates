// npm run setup: applies setup/norbix to your Norbix project with the Norbix CLI.
//
//   npm run setup                       everything below, in order
//   npm run setup -- --dry-run          read only: prints what it would change
//   npm run setup -- --only workflows   some steps only (comma list; names below)
//   npm run setup -- --bucket my-bucket --aws-profile my-aws [--aws-region us-east-1]
//                                       file storage: an S3 bucket you own, connected keyless
//   npm run setup -- --sendgrid-from you@example.com [--sendgrid-name "Mia Company"]
//                                       also a SendGrid integration, with a placeholder key
//
// Safe to run again: every step reads what is there first (by name) and only
// changes what differs from the files. It prints each change. The ids it finds
// or makes go to setup/ids.local.json and the env file (.env.local or .env).
//
// The project comes from PROJECT_ID (and NORBIX_CLI_PROFILE, NORBIX_REGION) in
// your env file. Nothing here calls an AI model or sends a real email.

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

const PROJECT_ID = required(
  'PROJECT_ID',
  `put your project id in ${ENV_FILE}, see .env.example`,
);
const project = readJson('project.json');
// Files the CLI reads (filled workflows, schema parts): outside the repo.
const TMP = mkdtempSync(path.join(os.tmpdir(), 'shoebox-setup-'));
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
  if (branding.mainColor === main && branding.accentColor === accent)
    same(`brand ${main} / ${accent}`);
  else
    change(`brand colours ${main} / ${accent}`, () =>
      norbix('project', 'set-colors', '--main', main, '--accent', accent),
    );

  const url = (settings.APP_URL || project.portalUrl).replace(/\/$/, '');
  if (contextOfProject().adminUrl === url) same(`app address ${url}`);
  else
    change(`app address (links in emails, allowed origin) ${url}`, () =>
      norbix('project', 'admin-portal', 'set-url', url),
    );

  const allowed = (norbix('project', 'cors').origins ?? []).map((o) =>
    String(o).replace(/\/$/, ''),
  );
  const missing = origins().filter((o) => !allowed.includes(o));
  if (!missing.length) same(`allowed origins ${origins().join(', ')}`);
  else
    change(`allowed origins: add ${missing.join(', ')}`, () =>
      norbix('project', 'cors', 'add', ...missing),
    );
}

function signUp() {
  const live = norbix('membership', 'settings', 'authorization').result ?? {};
  const { inviteOnly, anyoneCanSignUp } = project.signUp;
  if (
    live.inviteOnly === inviteOnly &&
    live.allowAnyoneToSignUp === anyoneCanSignUp
  )
    same('sign-up: invitations only');
  else
    change('sign-up: invitations only', () =>
      norbix(
        'membership',
        'settings',
        'authorization',
        'set',
        '--invite-only',
        String(inviteOnly),
        '--anyone-can-sign-up',
        String(anyoneCanSignUp),
      ),
    );
  if (!live.emailPreferences?.invitationViaEmail?.sendEmail)
    waiting.push(
      'The invitation email is off: Norbix Cloud → Membership → Authorization → "Invitation" email on (the CLI has no switch for it). Without it an invited client gets no email.',
    );
}

function messaging() {
  for (const module of ['email', 'push', 'sms']) {
    const list = norbix(module, 'integrations');
    const sandbox = itemsOf(list).find((i) =>
      /^(Fake|Sandbox)$/.test(i.emailProvider ?? i.provider ?? ''),
    );
    let id = sandbox && idOf(sandbox, 'int_');
    if (!id)
      id = change(`${module}: sandbox integration "Test Me"`, () =>
        firstId(
          norbix(module, 'integration', 'save', '--provider', 'Sandbox'),
          'int_',
        ),
      );
    else same(`${module}: sandbox "Test Me"`);
    if (id && list.defaultIntegrationId === id)
      same(`${module}: the sandbox is the default`);
    else if (id || DRY)
      change(`${module}: make the sandbox the default`, () =>
        norbix(module, 'integration', 'default', id),
      );
    keep(`${module}IntegrationId`, id);
  }

  const from = flag('sendgrid-from') || settings.SENDGRID_FROM;
  const sendgrid = findNamed(norbix('email', 'integrations'), 'SendGrid');
  if (sendgrid) {
    // Never written again: the real key you put in Norbix Cloud stays.
    same('SendGrid integration (its key is yours to put in Norbix Cloud)');
    keep('sendgridIntegrationId', idOf(sendgrid, 'int_'));
  } else if (from) {
    const name =
      flag('sendgrid-name') || settings.SENDGRID_NAME || 'Mia Company';
    const answer = change(
      `SendGrid integration, sender ${name} <${from}>, placeholder key (not the default)`,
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
    same(`file storage "${name}" is the default`);
    keep('filesIntegrationId', list.defaultIntegrationId);
    return;
  }
  const bucket = flag('bucket') || settings.FILES_BUCKET;
  if (!bucket) {
    waiting.push(
      'No file storage yet: run `npm run setup -- --only files --bucket <your S3 bucket> --aws-profile <profile>` (see setup/README.md, step 4).',
    );
    return;
  }
  change(
    `file storage: S3 bucket ${bucket}, keyless (a CloudFormation role only this integration may use)`,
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
      const file = path.join(TMP, 'files-role.cloudformation.yaml');
      writeFileSync(file, template);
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
        'Shoebox files',
        '--config',
        JSON.stringify({
          bucketName: bucket,
          region: awsRegion,
          roleArn: role,
          authMode: 'Keyless',
        }),
      );
      norbix('files', 'integration', 'default', integration);
      norbix('files', 'integration', 'test', integration);
      keep('filesIntegrationId', integration);
    },
  );
}

/**
 * The browser uploads straight to the bucket and opens files from it, so its
 * CORS lists every address the app runs at. Only with FILES_BUCKET (your own
 * S3 bucket, the AWS CLI signed in); put-bucket-cors replaces the rules.
 */
function bucketCors() {
  const bucket = flag('bucket') || settings.FILES_BUCKET;
  if (!bucket) {
    console.log(
      '  skipped: no FILES_BUCKET (a storage you connected yourself: add the app addresses to its CORS)',
    );
    return;
  }
  const profile = flag('aws-profile') || settings.AWS_PROFILE || 'default';
  const aws = (...a) =>
    spawnSync(
      'aws',
      [
        '--profile',
        profile,
        '--region',
        flag('aws-region') || settings.AWS_REGION || 'us-east-1',
        ...a,
      ],
      { encoding: 'utf8' },
    );
  const read = aws(
    's3api',
    'get-bucket-cors',
    '--bucket',
    bucket,
    '--output',
    'json',
  );
  if (read.status !== 0 && !/NoSuchCORSConfiguration/.test(read.stderr)) {
    waiting.push(
      `Bucket CORS not checked (${read.stderr.trim().split('\n')[0]}). Sign the AWS CLI in (\`aws sso login --profile ${profile}\`), then \`npm run setup -- --only bucketCors\`.`,
    );
    console.log('  waits: the AWS CLI could not read the bucket');
    return;
  }
  // Keep the live rule's methods and headers; only the origins come from here.
  const rule = (read.status === 0 ? JSON.parse(read.stdout) : {})
    .CORSRules?.[0] ?? {
    AllowedMethods: ['GET', 'PUT', 'POST', 'HEAD'],
    AllowedHeaders: ['*'],
    ExposeHeaders: ['ETag'],
    MaxAgeSeconds: 3000,
  };
  const want = origins();
  const live = [...(rule.AllowedOrigins ?? [])].sort();
  if (JSON.stringify(live) === JSON.stringify([...want].sort())) {
    same(`bucket CORS ${want.join(', ')}`);
    return;
  }
  change(`bucket CORS: ${want.join(', ')}`, () => {
    const put = aws(
      's3api',
      'put-bucket-cors',
      '--bucket',
      bucket,
      '--cors-configuration',
      JSON.stringify({ CORSRules: [{ ...rule, AllowedOrigins: want }] }),
    );
    if (put.status !== 0)
      throw new Error(`aws put-bucket-cors: ${put.stderr.trim()}`);
  });
}

function taxonomies() {
  const def = readJson('taxonomies/expense-categories.json');
  let taxonomy = idOf(
    findNamed(norbix('db', 'taxonomies'), def.slug) ?? {},
    'txn_',
  );
  if (taxonomy) same(`taxonomy ${def.name}`);
  else
    taxonomy = change(`taxonomy ${def.name}`, () =>
      firstId(
        norbix(
          'db',
          'taxonomy',
          'save',
          '--name',
          def.name,
          '--description',
          def.description,
        ),
        'txn_',
      ),
    );
  keep('categoryTaxonomyId', taxonomy);
  const have = Object.fromEntries(
    (taxonomy ? itemsOf(norbix('db', 'terms', taxonomy)) : []).map((t) => [
      t.slug,
      t.id,
    ]),
  );
  for (const term of def.terms) {
    if (have[term.slug]) continue;
    have[term.slug] = change(`term ${term.name}`, () => {
      const answer = norbix(
        'db',
        'term',
        'create',
        taxonomy,
        '--doc',
        JSON.stringify(term),
      );
      return answer.item?.id ?? answer.id ?? firstId(answer, '');
    });
  }
  if (def.terms.every((t) => have[t.slug])) same(`${def.terms.length} terms`);
  keep(
    'categories',
    Object.fromEntries(def.terms.map((t) => [t.slug, have[t.slug]])),
  );
}

const COLLECTIONS = [
  'office_clients',
  'client_profiles',
  'inbox_invoices',
  'bank_statements',
  // only the hosted live demo uses it (the nightly reset's baseline)
  'demo_baseline',
];

function collections() {
  const list = norbix('db', 'schemas');
  for (const name of COLLECTIONS) {
    const def = readJson(`schemas/${name}.json`);
    const tmp = (part) => {
      const file = path.join(TMP, `${name}.${part}.json`);
      writeFileSync(file, JSON.stringify(def[part]));
      return file;
    };
    const found = findNamed(list, name);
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
            tmp('schema'),
            '--ui-file',
            tmp('form'),
            '--settings',
            JSON.stringify(def.settings),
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
            tmp('schema'),
            '--ui-file',
            tmp('form'),
          );
          norbix('db', 'schema', 'publish', id, '--yes');
        });
    }
    // The list columns and filters of the records list in Norbix Cloud.
    if (id && def.list) {
      const liveList = norbix('db', 'schema', 'list-settings', id).settings;
      if (covers(liveList, def.list)) same(`collection ${name}: list columns`);
      else
        change(
          `collection ${name}: list columns ${def.list.columns.map((c) => c.field).join(', ')}`,
          () =>
            norbix(
              'ai',
              'tool',
              'call',
              'update_database_schema_list_settings',
              '--args',
              JSON.stringify({ id, settings: def.list, projectId: PROJECT_ID }),
              '--yes',
            ),
        );
    }
    keep(`collections.${name}`, id);
  }
}

/** Where the app runs: APP_URL, plus EXTRA_ORIGINS (comma list, e.g. the hosted demo). */
function origins() {
  return [
    settings.APP_URL || project.portalUrl,
    ...(settings.EXTRA_ORIGINS ?? '').split(','),
  ]
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

/**
 * The app's server key (the Admin Portal service user, which you make by hand,
 * setup/README.md step 7) also gets "Shoebox app server": it reads users for
 * /api/client-logins, so no browser login needs that right.
 */
function appServerRoles() {
  const name = settings.APP_SERVICE_USER || 'Shoebox app';
  const user = norbix('identities', 'list').identities?.find(
    (i) => i.name === name,
  );
  if (!user) {
    waiting.push(
      `No service user "${name}" yet (setup/README.md, step 7); then run \`npm run setup -- --only roles\` again.`,
    );
    return;
  }
  const want = ['Admin Portal Manager', 'Shoebox app server'];
  // A built-in role comes back by name, the project's own role by its id.
  const live = (norbix('users', 'get', user.id).user?.roles ?? []).map(String);
  const appServerId = ids.roles?.['app-server'];
  const has = (r) =>
    live.includes(r) ||
    (r === 'Shoebox app server' &&
      !!appServerId &&
      live.some((l) => l.endsWith(appServerId)));
  if (want.every(has)) same(`"${name}" has the roles ${want.join(' and ')}`);
  else
    change(`"${name}" gets the roles ${want.join(' and ')}`, () =>
      norbix(
        'users',
        'set-roles',
        user.id,
        ...want.flatMap((r) => ['--role', r]),
        '--yes',
      ),
    );
}

function roles() {
  const account = ids.accountId ?? contextOfProject().account;
  keep('accountId', account);
  const policies = norbix('users', 'policies');
  const roleList = norbix('users', 'roles');
  // Every role file: Mia's and the workflows' roles, and the live demo's.
  const ROLE_FILES = [
    'accountant',
    'automation',
    'demo-viewer',
    'demo-manager',
    'demo-reset',
    'app-server',
  ];
  for (const file of ROLE_FILES) {
    const def = readJson(`roles/${file}.json`);
    const document = JSON.stringify(def.policy.document)
      .replaceAll('{account}', account)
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
    keep(
      { accountant: 'accountantRoleId', automation: 'automationRoleId' }[
        file
      ] ?? `roles.${file}`,
      roleId,
    );
    if (def.service) {
      // A service user with only this role, e.g. "Demo reset". Its key is
      // issued by hand into demo-deploy.env.local (docs/demo-mode.md).
      const found = norbix('identities', 'list').identities?.find(
        (i) => i.name === def.service,
      );
      if (found) same(`service user "${def.service}"`);
      keep(
        `services.${file}`,
        found?.id ??
          change(`service user "${def.service}" with role ${def.role}`, () =>
            firstId(
              norbix(
                'users',
                'register',
                '--service',
                '--name',
                def.service,
                '--role',
                def.role,
              ),
              'usr_',
            ),
          ),
      );
    }
  }
  appServerRoles();
  const identity = norbix('identities', 'list').identities?.find(
    (i) => i.name === 'Office automations',
  );
  if (identity)
    same('execution identity "Office automations" (the workflows run as it)');
  keep(
    'automationUserId',
    identity?.id ??
      change('execution identity "Office automations"', () =>
        firstId(
          norbix(
            'identities',
            'create',
            '--name',
            'Office automations',
            '--role',
            'Office automations',
          ),
          'usr_',
        ),
      ),
  );
}

function templates() {
  const manifest = readJson('templates/templates.json');
  for (const [key, t] of Object.entries(manifest)) {
    const medium = t.push ? 'push' : 'email';
    const found = findNamed(norbix(medium, 'templates'), t.name);
    const id = found && idOf(found, 'tmpl_');
    const content = t.push
      ? { title: t.title, body: t.body }
      : { subject: t.subject, body: readText(`templates/${t.file}`) };
    if (id) {
      const live = norbix(medium, 'template', id).item ?? {};
      const liveContent =
        live.translations?.find((x) => x.language === 'en')?.content ?? {};
      const fits = Object.entries(content).every(
        ([k, v]) =>
          String(liveContent[k]?.code ?? liveContent[k] ?? '').trim() ===
          v.trim(),
      );
      if (fits && (live.description ?? '') === t.description) {
        same(`${medium} template "${t.name}"`);
        keep(`templates.${key}`, id);
        continue;
      }
    }
    const args = t.push
      ? [
          '--name',
          t.name,
          '--description',
          t.description,
          '--channel',
          'Transactional',
          '--title',
          t.title,
          '--body',
          t.body,
        ]
      : [
          '--name',
          t.name,
          '--description',
          t.description,
          '--channel',
          'Transactional',
          '--subject',
          t.subject,
          '--body-file',
          path.join(DEFINITION, 'templates', t.file),
          '--engine',
          'Mjml',
        ];
    const answer = change(
      `${medium} template "${t.name}"${id ? ' (text from the file)' : ''}`,
      () =>
        norbix(
          medium,
          'template',
          ...(id ? ['update', id] : ['create']),
          ...args,
        ),
    );
    keep(`templates.${key}`, id ?? (answer && firstId(answer, 'tmpl_')));
  }
}

const WORKFLOWS = [
  ['invoiceInbox', 'invoice-inbox.yaml'],
  ['invoiceMessages', 'invoice-messages.yaml'],
  ['statementMessages', 'statement-messages.yaml'],
  ['dailySummary', 'daily-summary.yaml'],
  ['bankStatement', 'bank-statement.yaml'],
];

function workflows() {
  const list = norbix('code', 'workflows', 'list');
  for (const [key, file] of WORKFLOWS) {
    const { workflow, missing } = fillPlaceholders(
      readYaml(`workflows/${file}`),
      ids,
    );
    if (missing.length) {
      const why = missing.some((m) => m.startsWith('mia'))
        ? 'Mia (the Accountant) does not exist yet: run `npm run seed -- --users`, then `npm run setup -- --only workflows`'
        : `missing ids: ${missing.join(', ')} (run the earlier steps first)`;
      waiting.push(`Workflow "${workflow.name}" waits: ${why}.`);
      console.log(`  waits: ${workflow.name} (${missing.join(', ')})`);
      continue;
    }
    // The id saved last time first; else an enabled one of that name (a switched-off twin is left alone).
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
    const file_ = path.join(TMP, `${key}.workflow.json`);
    writeFileSync(file_, JSON.stringify(workflow, null, 2));
    const check = (() => {
      try {
        return norbix('code', 'workflows', 'validate', '--file', file_);
      } catch (e) {
        if (e instanceof NorbixError)
          return { errors: e.errors.length ? e.errors : [e] };
        throw e;
      }
    })();
    const problems = check.errors ?? check.result?.errors ?? [];
    if (
      problems.length &&
      problems.every((p) => p.code === 'CM-ERRORS-WORKFLOWS-026')
    ) {
      waiting.push(
        `Workflow "${workflow.name}" waits for an AI model: add an LLM integration in Norbix Cloud (AI → LLM integrations, make it the default), then \`npm run setup -- --only workflows\`.`,
      );
      console.log(`  waits: ${workflow.name} (no AI model in the project yet)`);
      continue;
    }
    if (problems.length)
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
  const def = readJson('scheduler/invoice-summary.json');
  const workflow = ids.workflows?.dailySummary;
  if (!workflow || !ids.automationUserId) {
    waiting.push(
      'The Scheduler task "Invoice summary" waits for the workflow "Daily summary to Mia".',
    );
    return;
  }
  const found = findNamed(norbix('scheduler', 'list'), def.name);
  const id = found && idOf(found, 'tsk_');
  if (id) {
    const live = norbix('scheduler', 'get', id).item ?? {};
    const fits =
      live.cron === def.cron &&
      live.description === def.description &&
      live.isEnabled &&
      live.executionIdentityId === ids.automationUserId &&
      JSON.parse(live.payloadJson ?? '{}').workflowRef === workflow;
    if (fits) {
      same(`scheduled task ${def.name} (${def.cron})`);
      keep('scheduleTaskId', id);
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
      '--execution-identity',
      ids.automationUserId,
      '--initiator',
      ids.automationUserId,
      '--yes',
      ...(id ? ['--id', id] : []),
    ),
  );
  keep('scheduleTaskId', id ?? (answer && firstId(answer, 'tsk_')));
}

const STEPS = {
  modules,
  brand,
  signUp,
  messaging,
  files,
  bucketCors,
  taxonomies,
  collections,
  roles,
  templates,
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
  INBOX_WORKFLOW_ID: ids.workflows?.invoiceInbox,
  ACCOUNTANT_ROLE_ID: ids.accountantRoleId,
  DEMO_VIEWER_ROLE_ID: ids.roles?.['demo-viewer'],
  DEMO_MANAGER_ROLE_ID: ids.roles?.['demo-manager'],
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
if (waiting.length)
  console.log(
    '\nWaiting on you:\n' + waiting.map((w) => `  - ${w}`).join('\n'),
  );
