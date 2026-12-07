// npm run setup: applies setup/norbix to your Norbix project with the Norbix CLI.
//
//   npm run setup                      everything, in order
//   npm run setup -- --dry-run         print what it would create or change; change nothing
//   npm run setup -- --only templates,workflows
//
// Safe to run again: what exists (found by name, or by the id kept in
// setup/.state.json) is updated or kept, never made twice. The ids the app
// needs are written to .env.local. Settings: .env.local (see .env.example).
// Read setup/README.md first: it says which steps need you (keys, a bucket).

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import YAML from 'yaml';
import {
  DRY,
  NORBIX,
  ROOT,
  aws,
  change,
  env,
  fill,
  findNamed,
  firstId,
  get,
  keep,
  nbx,
  option,
  step,
  writeEnv,
} from './lib.mjs';

const read = (path) => readFileSync(join(NORBIX, path), 'utf8');
const json = (path) => JSON.parse(read(path));
const files = (dir, ext) =>
  readdirSync(join(NORBIX, dir))
    .filter((f) => f.endsWith(ext))
    .sort();
const PROJECT = json('project.json');

/** Where the app runs: APP_URL, plus EXTRA_ORIGINS (comma list, e.g. a hosted demo). */
const origins = () =>
  [env.APP_URL || PROJECT.appUrl, ...(env.EXTRA_ORIGINS ?? '').split(',')]
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

function project() {
  step('Project: brand colours, the app address, modules, sign-up off');
  change(
    `brand colours ${PROJECT.brand.main} / ${PROJECT.brand.accent}`,
    'project',
    'set-colors',
    '--main',
    PROJECT.brand.main,
    '--accent',
    PROJECT.brand.accent,
  );
  change(
    `app address ${env.APP_URL || PROJECT.appUrl}`,
    'project',
    'admin-portal',
    'set-url',
    env.APP_URL || PROJECT.appUrl,
  );
  change(
    `allowed browser origins: ${origins().join(', ')}`,
    'project',
    'cors',
    'add',
    ...origins(),
  );
  for (const m of PROJECT.modules)
    change(`module ${m} on`, 'module', 'enable', m, '-y');
  const owner = JSON.parse(read('roles/pet-owner.json'));
  change(
    'sign-up: invitations only; role "Pet owner" allowed in an invitation',
    'membership',
    'settings',
    'authorization',
    'set',
    '--invite-only',
    'true',
    '--anyone-can-sign-up',
    'false',
    '--registration-role',
    owner.role,
  );
  if (!get('accountId'))
    keep('accountId', firstId(nbx('ai', 'context'), 'acc_'));
}

function messaging() {
  step(
    'Email and SMS: the sandbox integrations "Test Me" (nothing leaves Norbix)',
  );
  for (const m of ['email', 'sms']) {
    let id = findNamed([m, 'integrations'], 'Test Me', 'int_');
    if (!id)
      id =
        firstId(
          change(
            `${m} sandbox integration`,
            m,
            'integration',
            'save',
            '--provider',
            'Sandbox',
          ),
          'int_',
        ) ?? findNamed([m, 'integrations'], 'Test Me', 'int_');
    change(`${m}: "Test Me" is the default`, m, 'integration', 'default', id);
    keep(`integrations.${m}`, id);
  }
  if (env.SENDGRID_FROM) {
    step(
      'SendGrid: with a placeholder key, not the default (put the real key in Norbix Cloud)',
    );
    const found = findNamed(['email', 'integrations'], 'SendGrid', 'int_');
    const answer = change(
      `SendGrid integration, sender ${env.SENDGRID_FROM}`,
      'email',
      'integration',
      'save',
      '--provider',
      'SendGrid',
      '--name',
      'SendGrid',
      '--from',
      env.SENDGRID_FROM,
      '--sender-name',
      env.SENDGRID_NAME || 'Pawbook Vet Clinic',
      '--config',
      JSON.stringify({ apiKey: 'SG.placeholder-replace-me' }),
      ...(found ? ['--id', found] : []),
    );
    keep('integrations.sendgrid', found || firstId(answer, 'int_'));
  }
}

function filesStorage() {
  step(
    'Files: pet records in your private S3 bucket, keyless (a role only this integration may use)',
  );
  const bucket = env.FILES_BUCKET;
  if (!bucket)
    return console.log(
      '  skipped: no FILES_BUCKET in .env.local (the app works; "Add a file" stays hidden)',
    );
  if (DRY)
    return console.log(
      `  would make bucket ${bucket} if missing (private), set its CORS to ${origins().join(', ')}, and the keyless role and integration if missing`,
    );
  // The browser uploads straight to the bucket: every address the app runs at.
  // put-bucket-cors replaces the rules, so all origins go in one call, every run.
  const cors = () =>
    aws(
      's3api',
      'put-bucket-cors',
      '--bucket',
      bucket,
      '--cors-configuration',
      JSON.stringify({
        CORSRules: [
          {
            AllowedOrigins: origins(),
            AllowedMethods: ['GET', 'PUT', 'HEAD'],
            AllowedHeaders: ['*'],
            MaxAgeSeconds: 3000,
          },
        ],
      }),
    );
  if (get('integrations.files')) {
    cors();
    return console.log(`  kept; bucket CORS: ${origins().join(', ')}`);
  }
  try {
    aws('s3api', 'head-bucket', '--bucket', bucket);
  } catch {
    aws('s3api', 'create-bucket', '--bucket', bucket);
    aws(
      's3api',
      'put-public-access-block',
      '--bucket',
      bucket,
      '--public-access-block-configuration',
      'BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true',
    );
  }
  cors();
  const integration = firstId(
    nbx('integrations', 'keyless-setup', 'files', 'aws'),
    'int_',
  );
  const template = nbx(
    'integrations',
    'keyless-setup',
    'files',
    'aws',
    '--integration-id',
    integration,
    '--template',
    'cloudformation',
  );
  const path = join(tmpdir(), 'pawbook-files-role.yaml');
  writeFileSync(
    path,
    typeof template.text === 'string'
      ? template.text
      : JSON.stringify(template),
  );
  const stack = `norbix-files-${bucket}`.slice(0, 128);
  const providers = aws(
    'iam',
    'list-open-id-connect-providers',
    '--output',
    'text',
  );
  aws(
    'cloudformation',
    'deploy',
    '--stack-name',
    stack,
    '--template-file',
    path,
    '--capabilities',
    'CAPABILITY_NAMED_IAM',
    '--parameter-overrides',
    `Bucket=${bucket}`,
    'Prefix=',
    `CreateOidcProvider=${providers.includes('hub.norbix.ai/oidc') ? 'false' : 'true'}`,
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
  ).trim();
  nbx(
    'files',
    'integration',
    'save',
    '--provider',
    'AwsS3',
    '--id',
    integration,
    '--name',
    'Pet records',
    '--config',
    JSON.stringify({
      bucketName: bucket,
      region: env.AWS_REGION || 'us-east-1',
      roleArn: role,
      authMode: 'Keyless',
    }),
  );
  nbx('files', 'integration', 'default', integration);
  nbx('files', 'integration', 'test', integration);
  console.log(`  → files integration ${integration} (bucket ${bucket})`);
  keep('integrations.files', integration);
}

function schemas() {
  step(
    'Collections: setup/norbix/schemas (made when missing; an existing one is kept)',
  );
  const all = files('schemas', '.json')
    .map((f) => json(`schemas/${f}`))
    .sort((a, b) => a.order - b.order);
  for (const c of all) {
    let id = findNamed(['db', 'schemas'], c.name, 'sch_');
    if (!id) {
      const dir = join(tmpdir(), `pawbook-${c.name}`);
      writeFileSync(`${dir}.schema.json`, JSON.stringify(c.schema));
      writeFileSync(`${dir}.ui.json`, JSON.stringify(c.form));
      id = firstId(
        change(
          `collection ${c.name}`,
          'db',
          'schema',
          'create',
          '--name',
          c.name,
          '--file',
          `${dir}.schema.json`,
          '--ui-file',
          `${dir}.ui.json`,
          '--settings',
          JSON.stringify(c.settings),
        ),
        'sch_',
      );
      change(`publish ${c.name}`, 'db', 'schema', 'publish', id, '--yes');
    } else console.log(`  kept ${c.name}`);
    keep(`collections.${c.name}`, id);
  }
}

function notifications() {
  step(
    'Marketing tag "offers" (group "News from the clinic"): what an owner says yes or no to',
  );
  const n = json('notifications/offers.json');
  const tr = (x) => [
    { language: 'en', content: { title: x.title, description: x.description } },
  ];
  const bodies = [
    [
      'group',
      {
        projectId: env.PROJECT_ID,
        channel: n.group.channel,
        groupDefinition: { tag: n.group.tag, translations: tr(n.group) },
      },
    ],
    [
      'tag',
      {
        projectId: env.PROJECT_ID,
        channel: n.tag.channel,
        groupTag: n.tag.group,
        tagDefinition: {
          tag: n.tag.tag,
          defaultDelivery: n.tag.defaultDelivery,
          translations: tr(n.tag),
        },
      },
    ],
  ];
  for (const [kind, body] of bodies) {
    try {
      change(
        `notification ${kind} ${kind === 'group' ? n.group.tag : n.tag.tag}`,
        'hub',
        'account',
        'notifications',
        kind,
        'save',
        '--body',
        JSON.stringify(body),
        '--yes',
      );
    } catch (e) {
      if (!String(e.message).includes('already exists')) throw e;
      console.log(`  kept ${kind}`);
    }
  }
}

function roles() {
  step('Roles and policies: setup/norbix/roles');
  for (const f of files('roles', '.json')) {
    const r = json(`roles/${f}`);
    let policy = null;
    if (r.document) {
      const doc = JSON.stringify(r.document)
        .replaceAll('{account}', get('accountId') ?? '<account>')
        .replaceAll('{project}', env.PROJECT_ID);
      policy = findNamed(['users', 'policies'], r.policy, 'pol_');
      if (policy)
        change(
          `policy ${r.policy} (update)`,
          'users',
          'policies',
          'update',
          policy,
          '--document',
          JSON.stringify({ ...JSON.parse(doc), pid: policy }),
        );
      else
        policy = firstId(
          change(
            `policy ${r.policy}`,
            'users',
            'policies',
            'create',
            '--name',
            r.policy,
            '--description',
            r.note,
            '--document',
            doc,
          ),
          'pol_',
        );
    }
    let role = findNamed(['users', 'roles'], r.role, '_nr_');
    if (!role)
      role = firstId(
        change(
          `role ${r.role}`,
          'users',
          'roles',
          'create',
          '--name',
          r.role,
          '--description',
          r.note,
          ...(policy ? ['--policy', policy] : []),
        ),
        '_nr_',
      );
    keep(`roles.${f.replace('.json', '')}`, role);
    if (r.service) {
      // A service user with only this role, e.g. "Demo reset" (its key is
      // issued by hand into demo-deploy.env.local; see docs/demo-mode.md).
      const svc =
        findNamed(['identities', 'list'], r.service, 'usr_') ??
        firstId(
          change(
            `service user "${r.service}"`,
            'users',
            'register',
            '--service',
            '--name',
            r.service,
            '--role',
            r.role,
          ),
          'usr_',
        );
      keep(`services.${f.replace('.json', '')}`, svc);
    }
    if (r.identity) {
      const id =
        findNamed(['identities', 'list'], r.role, 'usr_') ??
        firstId(
          change(
            `execution identity ${r.role}`,
            'identities',
            'create',
            '--name',
            r.role,
            '--role',
            r.role,
          ),
          'usr_',
        );
      keep('identities.automation', id);
    }
  }
}

function templates() {
  step('SMS and email templates: setup/norbix/templates');
  for (const f of files('templates', '.json')) {
    const t = json(`templates/${f}`);
    const tags = (t.tags ?? []).flatMap((x) => ['--tag', x]);
    const kind = t.kind === 'sms' ? 'sms' : 'email';
    const found = findNamed([kind, 'templates'], t.name, 'tmpl_');
    const verb = found
      ? [kind, 'template', 'update', found]
      : [kind, 'template', 'create'];
    const content =
      kind === 'sms'
        ? ['--body', read(`templates/${t.file}`).trim()]
        : [
            '--subject',
            t.subject,
            '--body-file',
            join(NORBIX, 'templates', t.file),
            '--engine',
            'Mjml',
          ];
    const answer = change(
      `${kind} template "${t.name}"${found ? ' (update)' : ''}`,
      ...verb,
      '--name',
      t.name,
      '--description',
      t.description,
      '--channel',
      t.channel,
      ...tags,
      ...content,
    );
    keep(`templates.${t.key}`, found || firstId(answer, 'tmpl_'));
  }
}

function workflows() {
  step(
    'Workflows: setup/norbix/workflows (validated, saved, published, switched on)',
  );
  const all = files('workflows', '.yaml')
    .map((f) => YAML.parse(read(`workflows/${f}`)))
    .sort((a, b) => a.order - b.order);
  for (const wf of all) {
    const { key, order, ...def } = wf;
    void order;
    const id =
      get(`workflows.${key}`) ??
      findNamed(['code', 'workflows', 'list'], def.name, 'wf_');
    const body = JSON.parse(fill(JSON.stringify(def)));
    if (id) body.workflowId = id;
    const path = join(tmpdir(), `pawbook-${key}.workflow.json`);
    writeFileSync(path, JSON.stringify(body, null, 2));
    if (DRY) {
      console.log(
        `  would ${id ? 'update' : 'create'} workflow "${def.name}", publish it and switch it on`,
      );
      continue;
    }
    nbx('code', 'workflows', 'validate', '--file', path);
    const saved = firstId(
      nbx('code', 'workflows', 'save', '--file', path),
      'wf_',
    );
    nbx('code', 'workflows', 'publish', saved, '--yes');
    try {
      nbx('code', 'workflows', 'enable', saved);
    } catch {
      /* already on */
    }
    console.log(`  → workflow "${def.name}" ${saved}`);
    keep(`workflows.${key}`, saved);
  }
}

function scheduler() {
  step(
    'Scheduler: setup/norbix/scheduler (one daily task per reminder, times in UTC)',
  );
  for (const f of files('scheduler', '.json')) {
    const t = json(`scheduler/${f}`);
    const found = findNamed(['scheduler', 'list'], t.name, 'tsk_');
    const identity = get('identities.automation') ?? '<identity>';
    const answer = change(
      `task "${t.name}" ${t.cron}${found ? ' (update)' : ''}`,
      'scheduler',
      'save',
      'workflow',
      '--name',
      t.name,
      '--description',
      t.description,
      '--cron',
      t.cron,
      '--workflow',
      get(`workflows.${t.workflow}`) ?? '<workflow>',
      '--execution-identity',
      identity,
      '--initiator',
      identity,
      '--yes',
      ...(found ? ['--id', found] : []),
    );
    keep(`tasks.${t.workflow}`, found || firstId(answer, 'tsk_'));
  }
}

function portal() {
  step(
    'The app\'s server user "Pawbook app" (Admin Portal service user); its key goes to .env.local',
  );
  const user =
    findNamed(['identities', 'list'], 'Pawbook app', 'usr_') ??
    firstId(
      change(
        'service user "Pawbook app"',
        'users',
        'register',
        '--service',
        '--name',
        'Pawbook app',
        '--role',
        'Admin Portal Manager',
      ),
      'usr_',
    );
  // Admin Portal Manager (Norbix's) plus "Pawbook app server" (reads users for
  // /api/people; setup/norbix/roles/app-server.json).
  change(
    '"Pawbook app" has the roles Admin Portal Manager and Pawbook app server',
    'users',
    'set-roles',
    user,
    '--role',
    'Admin Portal Manager',
    '--role',
    'Pawbook app server',
    '--yes',
  );
  change(
    'the admin portal acts as "Pawbook app"',
    'project',
    'admin-portal',
    'set-service-user',
    user,
  );
  if (env.API_KEY)
    return console.log('  .env.local already has an API_KEY: kept');
  if (DRY)
    return console.log(
      '  would issue an API key and write it to .env.local (not printed)',
    );
  const answer = nbx(
    'users',
    'api-keys',
    'issue',
    user,
    '--name',
    'Pawbook app (.env.local)',
  );
  const key = answer.apiKey ?? answer.key ?? answer.token ?? answer.secret;
  if (!key)
    throw new Error(
      'no key in the answer: issue one in Norbix Cloud and put it in .env.local as API_KEY',
    );
  writeEnv({ API_KEY: key });
  console.log('  → API_KEY written to .env.local (not shown)');
}

function writeIds() {
  step('.env.local: the ids the app reads');
  const values = {
    PROJECT_ID: env.PROJECT_ID,
    FILES_INTEGRATION_ID: get('integrations.files'),
    SMS_INTEGRATION_ID: get('integrations.sms'),
    EMAIL_INTEGRATION_ID: get('integrations.email'),
    OFFER_SMS_TEMPLATE_ID: get('templates.offerSms'),
    RECEPTION_ROLE_ID: get('roles.reception'),
    VET_ROLE_ID: get('roles.vet'),
    OWNER_ROLE_ID: get('roles.pet-owner'),
    DEMO_VIEWER_ROLE_ID: get('roles.demo-viewer'),
    DEMO_MANAGER_ROLE_ID: get('roles.demo-manager'),
  };
  if (DRY) return console.log('  would write', Object.keys(values).join(', '));
  writeEnv(values);
  console.log('  written');
}

const STEPS = {
  project,
  messaging,
  files: filesStorage,
  schemas,
  notifications,
  roles,
  templates,
  workflows,
  scheduler,
  portal,
};
const only = option('--only')?.split(',');
console.log(
  `Pawbook setup for ${env.PROJECT_ID ?? '(no PROJECT_ID)'}${DRY ? ' — dry run, nothing is changed' : ''}`,
);
try {
  for (const [name, run] of Object.entries(STEPS))
    if (!only || only.includes(name)) run();
  writeIds();
  console.log(
    `\nDone. Next: npm run seed (asks before it makes test users), then npm run dev.`,
  );
} catch (e) {
  console.error(`\n✗ ${e.message}`);
  process.exit(1);
}
void ROOT;
