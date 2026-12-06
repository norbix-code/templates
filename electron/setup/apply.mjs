// npm run setup: applies setup/norbix to your Norbix project with the Norbix CLI.
//
//   npm run setup                         everything below, in order
//   npm run setup -- --dry-run            read only: prints what it would change
//   npm run setup -- --only workflows     some steps only (comma list; names at the end)
//   npm run setup -- --bucket my-bucket --aws-profile my-aws [--aws-region us-east-1]
//                                         product photos storage: your S3 bucket, keyless
//   npm run setup -- --sendgrid-from you@example.com [--sendgrid-name "My shop"]
//                                         also a SendGrid integration with a placeholder key
//   npm run setup -- --new-api-key        issue a new API key for the shop server
//
// Safe to run again: every step reads what is there first (the id saved last
// time, else by name) and only changes what differs from the files. It prints
// each change. Ids go to setup/ids.local.json and your env file (.env.local or
// .env), both git-ignored. The shop server's API key is written straight into
// the env file and never printed.
//
// Nothing here sends a real email or takes a payment.

import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DEFINITION,
  ENV_FILE,
  NorbixError,
  ROOT,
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
const APP_URL = (settings.APP_URL || project.portalUrl).replace(/\/$/, '');
const TMP = mkdtempSync(path.join(os.tmpdir(), 'electron-setup-'));
const ids = loadIds();
if (ids.projectId && ids.projectId !== PROJECT_ID) {
  console.error(
    `setup/ids.local.json is for ${ids.projectId}, not ${PROJECT_ID}. Move it away to set up another project.`,
  );
  process.exit(2);
}
// Who gets the low-stock emails (a person at the warehouse).
ids.staffEmail =
  settings.STAFF_EMAIL || ids.staffEmail || 'warehouse@example.com';
ids.appUrl = APP_URL;
// What "Payment received" writes on the order and in the email: "(test mode)"
// while the provider runs on sandbox keys (PAYMENT_TEST_MODE, as the server).
ids.paymentLabel =
  settings.PAYMENT_TEST_MODE === 'false'
    ? 'Norbix Payments'
    : 'Norbix Payments (test mode)';

let changes = 0;
const waiting = [];
const envValues = {};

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

/** What `norbix ai context` says about this project (modules, account). */
function contextOfProject() {
  const context = norbix('ai', 'context');
  const p = context.projects?.find((x) => x.id === PROJECT_ID) ?? {};
  return {
    modules: (p.modules ?? []).map((m) => m.name.toLowerCase()),
    account: context.caller?.accountId,
  };
}

// ── the steps ────────────────────────────────────────────────────────────────

function modules() {
  const on = contextOfProject().modules;
  const name = (m) => ({ logs: 'logging' })[m] ?? m;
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
  // The CLI cannot read the address back: setup remembers what it saved.
  if (ids.savedAppUrl === APP_URL) same(`shop address ${APP_URL}`);
  else {
    change(`shop address (links in emails, allowed origin) ${APP_URL}`, () =>
      norbix('project', 'admin-portal', 'set-url', APP_URL),
    );
    keep('savedAppUrl', APP_URL);
  }
}

function languages() {
  const live = norbix('project');
  const item = live.item ?? live.project ?? live;
  const have = (item.languages ?? []).map((l) => l.code ?? l).sort();
  const want = [...project.languages].sort();
  if (JSON.stringify(have) === JSON.stringify(want))
    same(`languages ${want.join(', ')}`);
  else
    change(`languages ${project.languages.join(', ')}`, () =>
      norbix('project', 'set-languages', ...project.languages),
    );
  const def = item.defaultLanguage ?? item.language;
  if (def === project.defaultLanguage) same(`default language ${def}`);
  else
    change(`default language ${project.defaultLanguage}`, () =>
      norbix('project', 'set-default-language', project.defaultLanguage),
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
    const name = flag('sendgrid-name') || settings.SENDGRID_NAME || 'Electron';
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
    same(`product photo storage "${name}" is the default`);
    keep('filesIntegrationId', list.defaultIntegrationId);
    return;
  }
  const bucket = flag('bucket') || settings.FILES_BUCKET;
  if (!bucket) {
    waiting.push(
      'No storage for product photos yet (optional: the shop draws its own pictures). Run `npm run setup -- --only files,designs,photos --bucket <your S3 bucket> --aws-profile <profile>` (setup/README.md, step 5).',
    );
    return;
  }
  change(
    `product photo storage: S3 bucket ${bucket}, keyless (a CloudFormation role only this integration may use), CORS for ${APP_URL}`,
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
          {
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'inherit'],
          },
        );
        if (r.status !== 0)
          throw new Error(`aws ${a.slice(0, 2).join(' ')} failed`);
        return r.stdout.trim();
      };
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
        'Product photos',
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

function taxonomies() {
  const def = readJson('taxonomies/categories.json');
  const list = norbix('db', 'taxonomies');
  const found =
    itemsOf(list).find((t) => idOf(t, 'txn_') === ids.taxonomies?.categories) ??
    findNamed(list, def.name);
  let id = found && idOf(found, 'txn_');
  if (id) same(`taxonomy ${def.name}`);
  else
    id = change(`taxonomy ${def.name}`, () =>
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
  keep('taxonomies.categories', id);
  if (!id) return;
  // The extra term field "On sale" (meta.active): the shop hides a category
  // that is off, with its products and the bundles that use them.
  const fields = JSON.stringify(def.termFields);
  const saved = norbix('db', 'taxonomy', id)?.item?.termsMetaDataSchema?.json;
  if (saved === fields) same(`taxonomy ${def.name}: field On sale`);
  else
    change(`taxonomy ${def.name}: field On sale`, () =>
      norbix(
        'db',
        'taxonomy',
        'save',
        '--id',
        id,
        '--name',
        def.name,
        '--term-fields',
        fields,
        '--term-form',
        JSON.stringify(def.termForm),
      ),
    );
  const terms = itemsOf(norbix('db', 'terms', id, '--page-size', '100'));
  for (const term of def.terms) {
    // Match by slug or English name: Norbix may rewrite a slug from a new name.
    const live = terms.find(
      (t) => t.slug === term.slug || t.names?.en === term.name.en,
    );
    const doc = {
      name: term.name,
      description: term.description,
      slug: term.slug,
      meta: { active: term.active !== false },
    };
    if (!live)
      change(`category ${term.name.en}`, () =>
        norbix('db', 'term', 'create', id, '-d', JSON.stringify(doc)),
      );
    else if (
      live.slug === term.slug &&
      JSON.stringify(live.names) === JSON.stringify(term.name) &&
      JSON.stringify(live.descriptions) === JSON.stringify(term.description)
    )
      same(`category ${term.name.en}`);
    else
      change(
        `category ${term.name.en}: names in ${Object.keys(term.name).join(', ')}`,
        () =>
          norbix(
            'db',
            'term',
            'update',
            id,
            live.id,
            '-s',
            JSON.stringify({
              name: term.name,
              description: term.description,
              slug: term.slug,
            }),
          ),
      );
    // "On sale" is written once (a new category, or one from before the
    // switch existed); after that it is the shop owner's switch in Norbix.
    if (live && typeof live.meta?.active !== 'boolean')
      change(`category ${term.name.en}: on sale ${term.active !== false}`, () =>
        norbix(
          'db',
          'term',
          'update',
          id,
          live.id,
          '-s',
          JSON.stringify({ meta: { active: term.active !== false } }),
        ),
      );
  }
}

// In this order: a reference field points to a collection that must exist.
const COLLECTIONS = [
  'products',
  'variants',
  'bundles',
  'promotions',
  'monthly_box',
  'posts',
  'creators',
  'builds',
  'suppliers',
  'stock',
  'stock_alerts',
  'subscriptions',
  'orders',
  'cart_recoveries',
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
  ['shop-server', 'shopServer'],
  ['automation', 'automation'],
  ['staff', 'staff'],
];

function roles() {
  const account = ids.accountId ?? contextOfProject().account;
  keep('accountId', account);
  let policies = norbix('users', 'policies');
  const roleList = norbix('users', 'roles');
  const identities = norbix('identities', 'list').identities ?? [];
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
    keep(`roles.${key}`, roleId);

    if (!def.identity) continue;
    const identity = identities.find((i) => i.name === def.identity);
    if (identity) same(`service user "${def.identity}"`);
    const userId =
      identity?.id ??
      change(`service user "${def.identity}" with role ${def.role}`, () =>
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
      );
    keep(`identities.${key}`, userId);

    // The shop server's API key: straight into the env file, never printed.
    if (
      def.apiKey &&
      userId &&
      (!settings.API_KEY || argv.includes('--new-api-key'))
    ) {
      change(
        `API key for "${def.identity}" (90 days) → ${ENV_FILE} (API_KEY)`,
        () => {
          const answer = norbix(
            'users',
            'api-keys',
            'issue',
            userId,
            '--name',
            'Electron shop server',
            '--expires-in-days',
            '90',
          );
          const key =
            answer.key ??
            answer.apiKey ??
            answer.item?.key ??
            answer.result?.key;
          if (typeof key !== 'string')
            throw new Error('The CLI answered without a key.');
          writeEnv({ API_KEY: key });
        },
      );
    }
  }
}

function signUp() {
  const live = norbix('membership', 'settings', 'authorization').result ?? {};
  const want = project.signUp;
  const lower = (list) => (list ?? []).map((r) => r.toLowerCase()).sort();
  if (
    live.inviteOnly === want.inviteOnly &&
    live.allowAnyoneToSignUp === want.anyoneCanSignUp &&
    JSON.stringify(lower(live.defaultRoles)) ===
      JSON.stringify(lower(want.defaultRoles))
  )
    same('sign-up: anyone can create a customer account');
  else
    change(
      'sign-up: anyone can create a customer account (role Authenticated)',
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
}

function templates() {
  const manifest = readJson('templates/templates.json');
  const list = norbix('email', 'templates');
  // Norbix re-indents the MJML it stores: compare the text, not the spaces.
  const flat = (v) =>
    String(v ?? '')
      .replace(/\s+/g, ' ')
      .trim();
  for (const [key, t] of Object.entries(manifest)) {
    const found =
      itemsOf(list).find((x) => idOf(x, 'tmpl_') === ids.templates?.[key]) ??
      findNamed(list, t.name);
    const id = found && idOf(found, 'tmpl_');
    // Every language of the template, sent together (English and Lithuanian).
    const translations = [
      ['en', t.subject, t.file],
      ...(t.lt ? [['lt', t.lt.subject, t.lt.file]] : []),
    ].map(([language, subject, file]) => ({
      language,
      content: {
        subject,
        body: { code: readText(`templates/${file}`), templateEngine: 'Mjml' },
      },
    }));
    if (id) {
      const live = norbix('email', 'template', id).item ?? {};
      const fits =
        (live.description ?? '') === t.description &&
        translations.every((want) => {
          const got =
            live.translations?.find((x) => x.language === want.language)
              ?.content ?? {};
          return (
            flat(got.subject) === flat(want.content.subject) &&
            flat(got.body?.code) === flat(want.content.body.code)
          );
        });
      if (fits) {
        same(
          `email template "${t.name}" (${translations.map((x) => x.language).join(', ')})`,
        );
        keep(`templates.${key}`, id);
        continue;
      }
    }
    const file = tmpFile(`${key}.translations.json`, translations);
    const answer = change(
      `email template "${t.name}" (${translations.map((x) => x.language).join(', ')})${id ? ', text from the files' : ''}`,
      () =>
        norbix(
          'email',
          'template',
          ...(id ? ['update', id] : ['create']),
          '--name',
          t.name,
          '--description',
          t.description,
          '--translations',
          `@${file}`,
          ...(id ? [] : ['--channel', 'Transactional', '--engine', 'Mjml']),
        ),
    );
    keep(`templates.${key}`, id ?? (answer && firstId(answer, 'tmpl_')));
  }
}

// In this order: a workflow that starts another names it by its id.
const WORKFLOWS = [
  ['orderPaid', 'order-paid.yaml'],
  ['paymentReceived', 'payment-received.yaml'],
  ['releaseLine', 'release-line.yaml'],
  ['releaseOrder', 'release-order.yaml'],
  ['lowStock', 'low-stock-alert.yaml'],
  ['cartReminder', 'cart-reminder.yaml'],
  ['cartReminders', 'cart-reminders.yaml'],
  ['boxOrder', 'box-order.yaml'],
  ['monthlyBox', 'monthly-box.yaml'],
];

function workflows() {
  const list = norbix('code', 'workflows', 'list');
  for (const [key, file] of WORKFLOWS) {
    if (!existsSync(path.join(DEFINITION, 'workflows', file))) continue;
    const { workflow, missing } = fillPlaceholders(
      readYaml(`workflows/${file}`),
      ids,
    );
    if (missing.length) {
      waiting.push(
        `Workflow "${workflow.name}" waits for: ${missing.join(', ')} (run the earlier steps first).`,
      );
      console.log(`  waits: ${workflow.name} (${missing.join(', ')})`);
      continue;
    }
    // Explanations for people (`about:`) stay in the file, not in Norbix.
    for (const step of workflow.steps) delete step.about;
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
      throw new Error(
        `${file}: ${problems.map((p) => `${p.path ?? ''} ${p.message}`).join('; ')}`,
      );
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
  envValues.ORDER_PAID_WORKFLOW_ID = ids.workflows?.orderPaid;
  envValues.RELEASE_ORDER_WORKFLOW_ID = ids.workflows?.releaseOrder;
  envValues.BOX_ORDER_WORKFLOW_ID = ids.workflows?.boxOrder;
}

const TASKS = [
  ['cartReminders', 'cart-reminders.json'],
  ['monthlyBox', 'monthly-box.json'],
];

function scheduler() {
  const runsAs = ids.identities?.automation;
  const list = norbix('scheduler', 'list');
  for (const [key, file] of TASKS) {
    const def = readJson(`scheduler/${file}`);
    const workflow = ids.workflows?.[def.workflowKey];
    if (!workflow || !runsAs) {
      waiting.push(`The Scheduler task "${def.name}" waits for its workflow.`);
      continue;
    }
    const found =
      itemsOf(list).find((t) => idOf(t, 'tsk_') === ids.tasks?.[key]) ??
      findNamed(list, def.name);
    const id = found && idOf(found, 'tsk_');
    if (id) {
      const live = norbix('scheduler', 'get', id).item ?? {};
      const payload = JSON.parse(live.payloadJson ?? '{}');
      if (
        live.cron === def.cron &&
        live.description === def.description &&
        live.isEnabled &&
        live.executionIdentityId === runsAs &&
        payload.workflowRef === workflow
      ) {
        same(`scheduled task ${def.name} (${def.cron})`);
        keep(`tasks.${key}`, id);
        continue;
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
        runsAs,
        '--initiator',
        runsAs,
        '--enabled',
        '--yes',
        ...(id ? ['--id', id] : []),
      ),
    );
    keep(`tasks.${key}`, id ?? (answer && firstId(answer, 'tsk_')));
  }
}

function payments() {
  const list = itemsOf(norbix('payments', 'integrations'));
  const usable = list.find((i) =>
    /Neopay|Montonio/i.test(i.provider ?? i.paymentProvider ?? ''),
  );
  if (usable) {
    same(
      `payment provider ${usable.provider ?? usable.paymentProvider} connected`,
    );
    envValues.PAYMENT_INTEGRATION_ID =
      settings.PAYMENT_INTEGRATION_ID || idOf(usable, 'int_');
    envValues.PAYMENT_PROVIDER = /neopay/i.test(
      usable.provider ?? usable.paymentProvider ?? '',
    )
      ? 'Neopay'
      : 'Montonio';
  } else
    waiting.push(
      'No payment provider yet: the shop SIMULATES the payment step and says so. To take test payments, connect Montonio or Neopay in TEST mode (setup/README.md, step 8), then run `npm run setup -- --only payments` and set PAYMENTS=norbix.',
    );
}

// The makers' print files, code and pin tables (setup/seed/designs/<build>/)
// go to the files storage under designs/<build>/. A file whose size already
// matches is left alone; nothing else in the storage is touched.
const DESIGNS = path.join(ROOT, 'setup/seed/designs');
const PHOTOS = path.join(ROOT, 'setup/seed/photos');

/**
 * The files of a local folder that differ from `folder` in the storage. Same
 * size is not proof (an STL's size is only its triangle count): a file of the
 * same size is downloaded and compared byte for byte.
 */
function staleFiles(integration, localDir, folder, names) {
  const live = new Map(
    itemsOf(norbix('files', 'list', folder, '-i', integration, '--all')).map(
      (f) => [String(f.path).split('/').pop(), f.resource?.sizeBytes],
    ),
  );
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'files-'));
  return names.filter((f) => {
    const file = path.join(localDir, f);
    if (live.get(f) !== statSync(file).size) return true;
    const copy = path.join(tmp, f);
    norbix('files', 'download', `${folder}/${f}`, copy, '-i', integration);
    return !readFileSync(copy).equals(readFileSync(file));
  });
}

const contentType = (f) =>
  f.endsWith('.stl')
    ? 'model/stl'
    : f.endsWith('.md')
      ? 'text/markdown'
      : f.endsWith('.jpg')
        ? 'image/jpeg'
        : 'text/plain';

// The makers' print files, code and pin tables (setup/seed/designs/<build>/)
// go to the files storage under designs/<build>/ (private: the shop server
// hands them out). Nothing else in the storage is touched.
function designs() {
  const integration = ids.filesIntegrationId;
  if (!integration) {
    waiting.push(
      'No files storage: the build pages show no downloads until one is connected (`npm run setup -- --only files,designs,photos`, setup/README.md, step 5).',
    );
    return;
  }
  if (!existsSync(DESIGNS)) return;
  for (const build of readdirSync(DESIGNS).sort()) {
    const folder = `designs/${build}`;
    const local = readdirSync(path.join(DESIGNS, build)).sort();
    const stale = staleFiles(
      integration,
      path.join(DESIGNS, build),
      folder,
      local,
    );
    if (!stale.length) {
      same(`print files and code: ${folder} (${local.length} files)`);
      continue;
    }
    change(`print files and code: ${folder}: ${stale.join(', ')}`, () => {
      for (const f of stale)
        norbix(
          'files',
          'upload',
          path.join(DESIGNS, build, f),
          `${folder}/${f}`,
          '-i',
          integration,
          '--content-type',
          contentType(f),
        );
    });
  }
}

// Licensed product photos (setup/seed/photos/<slug>.jpg, see photos.json) go
// to products/ in the files storage, published (anyone with the link may read
// them, as on any shop). Their links are kept in ids.local.json; the seed and
// this step write them onto the products with the credit.
function photos() {
  const integration = ids.filesIntegrationId;
  if (!integration) {
    waiting.push(
      'No files storage: products show their drawings, not photos (`npm run setup -- --only files,designs,photos`).',
    );
    return;
  }
  if (!existsSync(PHOTOS)) return;
  const local = readdirSync(PHOTOS)
    .filter((f) => f.endsWith('.jpg'))
    .sort();
  const stale = staleFiles(integration, PHOTOS, 'products', local);
  if (stale.length)
    change(`product photos: upload ${stale.length} to products/`, () => {
      for (const f of stale)
        norbix(
          'files',
          'upload',
          path.join(PHOTOS, f),
          `products/${f}`,
          '-i',
          integration,
          '--content-type',
          'image/jpeg',
        );
    });
  else same(`product photos: ${local.length} in products/`);
  const missing = local.filter((f) => !ids.photos?.[f.replace(/\.jpg$/, '')]);
  if (missing.length || stale.length)
    change(`product photos: public links for ${local.length}`, () => {
      for (const f of local) {
        const answer = norbix(
          'files',
          'publish',
          `products/${f}`,
          '-i',
          integration,
        );
        keep(`photos.${f.replace(/\.jpg$/, '')}`, answer.publicUrl);
      }
    });
  // The products themselves: photo link and credit, where they differ.
  const credit = JSON.parse(
    readFileSync(path.join(ROOT, 'setup/seed/photos.json'), 'utf8'),
  ).products;
  const products = [];
  for (let after; ;) {
    const page = norbix(
      'db',
      'find',
      'products',
      '--filter',
      '{}',
      '--page-size',
      '100',
      ...(after ? ['--after', after] : []),
    );
    products.push(...itemsOf(page));
    if (!page.list?.hasMore) break;
    after = page.list.startingAfter;
  }
  for (const row of products) {
    const url = ids.photos?.[row.slug] ?? '';
    const c = url ? credit[row.slug] : undefined;
    const want = {
      photo_url: url && c ? url : '',
      photo_author: c?.author ?? '',
      photo_licence: c?.licence ?? '',
      photo_licence_url: c?.licence_url ?? '',
      photo_source: c?.source ?? '',
    };
    if (Object.entries(want).every(([k, v]) => (row[k] ?? '') === v)) continue;
    change(
      `product ${row.slug}: ${want.photo_url ? 'photo and credit' : 'no photo'}`,
      () =>
        norbix(
          'db',
          'update',
          'products',
          '--id',
          row._id?.$oid ?? row._id ?? row.id,
          '-u',
          JSON.stringify(want),
        ),
    );
  }
}

const STEPS = {
  modules,
  brand,
  languages,
  messaging,
  files,
  taxonomies,
  collections,
  roles,
  signUp,
  templates,
  workflows,
  scheduler,
  payments,
  designs,
  photos,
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

envValues.STAFF_ROLE_ID = ids.roles?.staff;
envValues.FILES_INTEGRATION_ID = ids.filesIntegrationId;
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
if (waiting.length)
  console.log(
    '\nWaiting on you:\n' + waiting.map((w) => `  - ${w}`).join('\n'),
  );
