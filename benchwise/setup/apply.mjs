/* eslint-disable no-console -- a command-line script: it prints what it does */
// npm run setup — applies setup/norbix to your Norbix project with the Norbix CLI.
//
//   npm run setup                 create what is missing, update what exists (safe to run twice)
//   npm run setup -- --dry-run    read the project and print what it would create or change; change nothing
//
// Needs: the Norbix CLI signed in (`norbix login --project <id> --region <region>`), and in .env.local
// PROJECT_ID, NORBIX_REGION and (optional) NORBIX_CLI_PROFILE. It writes the ids the app needs back
// into .env.local (and issues the app server's API key there once). It never prints a key.
//
// Order: modules → brand → collections → roles and policies → service users → email templates →
// integrations check → workflows → scheduler → .env.local. Each step says what it did.

import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import YAML from 'yaml';
import { itemsOf, nbx, required, saveEnv, settings } from './lib/norbix.mjs';

const DRY = process.argv.includes('--dry-run');
const DIR = 'setup/norbix';
const TMP = mkdtempSync(join(tmpdir(), 'benchwise-setup-'));
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const files = (dir, ext) =>
  readdirSync(join(DIR, dir))
    .filter((f) => f.endsWith(ext))
    .sort();
const tmp = (name, value) => {
  const path = join(TMP, name);
  writeFileSync(
    path,
    typeof value === 'string' ? value : JSON.stringify(value, null, 2),
  );
  return path;
};
const changes = [];
function act(what, fn) {
  changes.push(what);
  console.log(`${DRY ? 'would ' : ''}${what}`);
  return DRY ? undefined : fn();
}
const say = (line) => console.log(`  ${line}`);

const project = json(join(DIR, 'project.json'));
const APP_URL = settings.APP_URL || 'http://localhost:3214';

// ── 0. Which project ────────────────────────────────────────────────
const info = nbx('project').item ?? {};
console.log(
  `Project: ${info.name ?? '?'} (${required('PROJECT_ID')}, ${settings.NORBIX_REGION || 'nb-us-virginia'})${DRY ? ' — dry run' : ''}`,
);

// ── 1. Modules ──────────────────────────────────────────────────────
for (const m of project.modules)
  act(`turn on module ${m}`, () => nbx('module', 'enable', m, '--yes'));

// ── 2. Brand and portal address ─────────────────────────────────────
if (
  info.brand?.mainColor?.toLowerCase() !== project.brand.main.toLowerCase() ||
  info.brand?.accentColor?.toLowerCase() !== project.brand.accent.toLowerCase()
) {
  act(`set brand colours ${project.brand.main} / ${project.brand.accent}`, () =>
    nbx(
      'project',
      'set-colors',
      '--main',
      project.brand.main,
      '--accent',
      project.brand.accent,
    ),
  );
}
// The browser origins the project accepts: APP_URL plus EXTRA_ORIGINS (comma
// list, e.g. the hosted demo https://benchwise.norbix.io).
const origins = [APP_URL, ...(settings.EXTRA_ORIGINS ?? '').split(',')]
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);
act(`allow the browser origins ${origins.join(', ')}`, () =>
  nbx('project', 'cors', 'add', ...origins),
);
if ((info.adminUrl ?? '').replace(/\/$/, '') !== APP_URL.replace(/\/$/, '')) {
  act(
    `set the portal address to ${APP_URL} (email links and invitations open it)`,
    () => nbx('project', 'admin-portal', 'set-url', APP_URL),
  );
}

// ── 3. Collections ──────────────────────────────────────────────────
const ORDER = ['projects', 'candidates', 'applications', 'interviews'];
const existingSchemas = Object.fromEntries(
  itemsOf(nbx('db', 'schemas')).map((s) => [s.schemaName, s.viewId]),
);
for (const name of ORDER) {
  const def = json(join(DIR, 'schemas', `${name}.json`));
  const dataFile = tmp(`${name}.schema.json`, def.schema);
  const uiFile = tmp(`${name}.ui.json`, def.form);
  let id = existingSchemas[name];
  if (id) {
    act(`update collection ${name} and publish it`, () => {
      nbx(
        'db',
        'schema',
        'update',
        id,
        '--file',
        dataFile,
        '--ui-file',
        uiFile,
      );
      nbx('db', 'schema', 'publish', id, '--yes');
    });
  } else {
    id = act(`create collection ${name} and publish it`, () => {
      const created = nbx(
        'db',
        'schema',
        'create',
        '--name',
        name,
        '--file',
        dataFile,
        '--ui-file',
        uiFile,
      );
      nbx('db', 'schema', 'publish', created.id, '--yes');
      return created.id;
    });
  }
  if (def.settings?.recordOwner || def.settings?.ownRecords) {
    act(
      `  ${name}: records have an owner, signed-in users create their own`,
      () =>
        id &&
        nbx(
          'db',
          'schema',
          'settings',
          'set',
          id,
          '--record-owner',
          String(!!def.settings.recordOwner),
          '--own-records',
          String(!!def.settings.ownRecords),
        ),
    );
  }
  const l = def.list;
  act(
    `  ${name}: list columns ${l.columns.join(', ')}`,
    () =>
      id &&
      nbx(
        'db',
        'schema',
        'list-settings',
        'set',
        id,
        '--columns',
        l.columns.join(','),
        '--sort',
        l.sort,
        ...(l.desc ? ['--desc'] : []),
        ...(l.filters?.length ? ['--filters', l.filters.join(',')] : []),
      ),
  );
}

// ── 4. Policies and roles ───────────────────────────────────────────
const policies = Object.fromEntries(
  (nbx('users', 'policies').policies ?? []).map((p) => [p.name, p.id]),
);
const roles = Object.fromEntries(
  (nbx('users', 'roles').roles ?? []).map((r) => [r.name, r.viewId]),
);
const roleDefs = files('roles', '.json').map((f) =>
  json(join(DIR, 'roles', f)),
);
for (const r of roleDefs) {
  let pid = policies[r.policy];
  if (pid) {
    act(`update policy "${r.policy}"`, () =>
      nbx(
        'users',
        'policies',
        'update',
        pid,
        '--document',
        '@' +
          tmp('p.json', {
            version: '2026-09-17',
            pid,
            permissions: r.permissions,
          }),
      ),
    );
  } else {
    pid = act(
      `create policy "${r.policy}"`,
      () =>
        nbx(
          'users',
          'policies',
          'create',
          '--name',
          r.policy,
          '--description',
          r.description,
          '--document',
          '@' +
            tmp('p.json', {
              version: '2026-09-17',
              permissions: r.permissions,
            }),
        ).id,
    );
  }
  if (roles[r.role]) {
    act(`update role "${r.role}" (policy "${r.policy}")`, () =>
      nbx(
        'users',
        'roles',
        'update',
        roles[r.role],
        '--policy',
        pid,
        '--description',
        r.description,
      ),
    );
  } else {
    roles[r.role] = act(
      `create role "${r.role}" — ${r.note}`,
      () =>
        nbx(
          'users',
          'roles',
          'create',
          '--name',
          r.role,
          '--description',
          r.description,
          '--policy',
          pid,
        ).id,
    );
  }
}

// ── 5. Service users (the workflows' identity, the app server) ──────
const logins = itemsOf(nbx('users', 'list'));
const serviceId = {};
for (const r of roleDefs.filter((d) => d.serviceUser)) {
  const name = r.serviceUser.name;
  const want = [r.role, ...(r.extraRoles ?? [])];
  const found = logins.find(
    (u) => u.type === 'Service' && u.generalInfo?.displayName === name,
  );
  if (found) {
    serviceId[name] = found.id;
    act(`service user "${name}": roles ${want.join(', ')}`, () =>
      nbx(
        'users',
        'set-roles',
        found.id,
        ...want.flatMap((x) => ['--role', x]),
        '--yes',
      ),
    );
  } else {
    serviceId[name] = act(
      `create service user "${name}" with roles ${want.join(', ')}`,
      () =>
        nbx(
          'users',
          'register',
          '--service',
          '--name',
          name,
          ...want.flatMap((x) => ['--role', x]),
          '--skip-default-role',
        ).id,
    );
  }
}

// ── 6. Email templates ──────────────────────────────────────────────
const templates = Object.fromEntries(
  itemsOf(nbx('email', 'templates')).map((t) => [
    t.templateName,
    t.viewId ?? t.id,
  ]),
);
for (const t of json(join(DIR, 'templates', 'templates.json'))) {
  const body = join(DIR, 'templates', t.file);
  if (templates[t.name]) {
    act(`update email template "${t.name}"`, () =>
      nbx(
        'email',
        'template',
        'update',
        templates[t.name],
        '--name',
        t.name,
        '--subject',
        t.subject,
        '--body-file',
        body,
      ),
    );
  } else {
    templates[t.name] = act(`create email template "${t.name}"`, () => {
      const res = nbx(
        'email',
        'template',
        'create',
        '--name',
        t.name,
        '--subject',
        t.subject,
        '--body-file',
        body,
      );
      return res.id ?? res.templateId ?? res.viewId;
    });
  }
}

// ── 7. Integrations: what is connected (setup/norbix/integrations.md) ──
const email = nbx('integrations', 'email');
const emailId = email.defaultIntegrationId;
const filesInt = itemsOf(nbx('files', 'integrations')).find(
  (i) => i.isEnabled !== false,
);
const llm = itemsOf(nbx('ai', 'llms')).find((i) => i.isEnabled !== false);
console.log('integrations');
say(
  `email:  ${emailId ? 'default set' : 'MISSING — add one (the sandbox "Test Me" is fine)'}`,
);
say(
  `files:  ${filesInt ? `"${filesInt.integrationName}"` : 'MISSING — the careers form cannot store CVs (see integrations.md)'}`,
);
say(
  `AI model: ${llm ? `"${llm.integrationName}"` : 'MISSING — the workflow "CV triage" is skipped until one exists (see integrations.md)'}`,
);

// ── 8. Workflows ────────────────────────────────────────────────────
const workflows = Object.fromEntries(
  itemsOf(nbx('code', 'workflows', 'list')).map((w) => [w.name, w.workflowId]),
);
function fill(value, wf) {
  if (typeof value === 'string') {
    const whole = /^\{\{file:(.+)\}\}$/.exec(value);
    if (whole)
      return readFileSync(join(DIR, 'workflows', whole[1]), 'utf8').trimEnd();
    return value.replace(/\{\{(\w+):([^}]+)\}\}/g, (_m, kind, name) => {
      const id =
        { user: serviceId, template: templates, workflow: workflows }[kind]?.[
          name
        ] ?? (kind === 'integration' && name === 'email' ? emailId : undefined);
      if (!id && !DRY)
        throw new Error(`${wf}: nothing found for {{${kind}:${name}}}`);
      return id ?? `<${kind}:${name}>`;
    });
  }
  if (Array.isArray(value)) return value.map((v) => fill(v, wf));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([k]) => k !== 'about')
        .map(([k, v]) => [k, fill(v, wf)]),
    );
  }
  return value;
}
// a workflow another one starts goes first
const wfFiles = [
  'interview-reminder.yaml',
  'interview-reminders.yaml',
  'cv-triage.yaml',
];
for (const f of [
  ...wfFiles,
  ...files('workflows', '.yaml').filter((x) => !wfFiles.includes(x)),
]) {
  const def = fill(
    YAML.parse(readFileSync(join(DIR, 'workflows', f), 'utf8')),
    f,
  );
  if (!llm && def.steps.some((s) => s.kind === 'ai.invoke')) {
    console.log(
      `skip workflow "${def.name}": it has an AI step and the project has no AI model integration yet`,
    );
    continue;
  }
  if (workflows[def.name]) def.workflowId = workflows[def.name];
  const file = tmp(f.replace('.yaml', '.json'), def);
  workflows[def.name] =
    act(
      `${def.workflowId ? 'update' : 'create'} workflow "${def.name}", publish and enable it`,
      () => {
        nbx('code', 'workflows', 'validate', '-f', file);
        const saved = nbx('code', 'workflows', 'save', '-f', file);
        // the save answer nests the id; take the first wf_… in it
        const id =
          JSON.stringify(saved).match(/"(wf_[0-9A-Za-z]+)"/)?.[1] ??
          def.workflowId;
        nbx('code', 'workflows', 'publish', id, '--yes');
        nbx('code', 'workflows', 'enable', id);
        return id;
      },
    ) ?? workflows[def.name];
}

// ── 9. Scheduler ────────────────────────────────────────────────────
const tasks = Object.fromEntries(
  itemsOf(nbx('scheduler', 'list')).map((t) => [t.name, t.taskId]),
);
for (const f of files('scheduler', '.json')) {
  const t = json(join(DIR, 'scheduler', f));
  act(
    `${tasks[t.name] ? 'update' : 'create'} scheduler task "${t.name}" (${t.cron} UTC → workflow "${t.workflow}")`,
    () => {
      if (!workflows[t.workflow])
        throw new Error(
          `scheduler "${t.name}": workflow "${t.workflow}" does not exist`,
        );
      nbx(
        'ai',
        'tool',
        'call',
        'save_scheduler_task',
        '--yes',
        '--args',
        JSON.stringify({
          ...(tasks[t.name] ? { taskId: tasks[t.name] } : {}),
          name: t.name,
          description: t.description,
          cron: t.cron,
          initiatorUserId: serviceId[t.runAs],
          isEnabled: t.enabled,
          task: { type: 'WorkflowCall', workflowRef: workflows[t.workflow] },
          confirm: true,
        }),
      );
    },
  );
}

// ── 10. What the app needs, into .env.local ─────────────────────────
const server = serviceId['Benchwise server'];
const values = {
  FILES_INTEGRATION_ID: filesInt?.viewId,
  TRIAGE_WORKFLOW_ID: workflows['CV triage'],
  HR_ROLE_ID: roles.HR,
  LEAD_ROLE_ID: roles['Project lead'],
  // The live demo's two roles (used only with DEMO_MODE=true)
  DEMO_VIEWER_ROLE_ID: roles['demo-viewer'],
  DEMO_MANAGER_ROLE_ID: roles['demo-manager'],
  // npm run test:demo-access tries to send this template as a demo login
  CHECK_EMAIL_TEMPLATE_ID: templates['Thank you for your CV'],
};
act(
  'write FILES_INTEGRATION_ID, TRIAGE_WORKFLOW_ID, HR_ROLE_ID, LEAD_ROLE_ID, DEMO_*_ROLE_ID into .env.local',
  () => saveEnv(values),
);
if (server)
  act('make "Benchwise server" the admin portal service user', () =>
    nbx('project', 'admin-portal', 'set-service-user', server),
  );
if (!settings.API_KEY) {
  act(
    'issue an API key for "Benchwise server" into .env.local (API_KEY, 90 days; not printed)',
    () => {
      const res = nbx(
        'users',
        'api-keys',
        'issue',
        server,
        '--name',
        'Benchwise app server (.env.local)',
        '--expires-in-days',
        '90',
      );
      const key = res.apiKey ?? res.key ?? res.item?.apiKey ?? res.item?.key;
      if (!key) throw new Error('the API key was not in the answer');
      saveEnv({ API_KEY: key });
    },
  );
}

console.log(
  `\n${DRY ? 'Dry run: nothing was changed.' : 'Done.'} ${changes.length} step(s).`,
);
if (!filesInt || !llm)
  console.log(
    'Still to connect: see setup/norbix/integrations.md (files storage, AI model).',
  );
