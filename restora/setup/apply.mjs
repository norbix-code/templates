// npm run setup: applies setup/norbix to your Norbix project with the norbix
// CLI. Safe to run again: it creates what is missing, updates what differs and
// leaves the rest. Prints what it did.
//
//   npm run setup                 apply
//   npm run setup -- --dry-run    only print what it would do (reads, no writes)
//   npm run setup -- --issue-key  also issue an API key for the app's service
//                                 user and write it to .env.local (never printed)
//
// Needs: the norbix CLI signed in for your project, PROJECT_ID in .env.local.
// It never connects anything that costs money and never stores a key you did
// not give it. What it cannot do alone (a files storage, an AI model key) it
// names at the end; see setup/norbix/integrations.md.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import yaml from 'js-yaml';
import { norbix, projectId, saveSettings, setting } from './lib/norbix-cli.mjs';

const DIR = 'setup/norbix';
const dryRun = process.argv.includes('--dry-run');
const issueKey = process.argv.includes('--issue-key');
const todo = []; // what the user still has to do
const env = {}; // settings for .env.local

const read = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const files = (d) =>
  fs
    .readdirSync(path.join(DIR, d))
    .filter((f) => /\.(json|ya?ml)$/.test(f))
    .sort();

function say(action, what) {
  const verb = dryRun
    ? { create: 'would create', update: 'would update', ok: 'unchanged' }[
        action
      ]
    : { create: 'created', update: 'updated', ok: 'unchanged' }[action];
  console.warn(`${verb.padEnd(14)} ${what}`);
}

/** Whether `live` holds every value of `want` (Norbix may add fields of its own). */
function holds(live, want) {
  if (Array.isArray(want))
    return (
      Array.isArray(live) &&
      live.length === want.length &&
      want.every((w, i) => holds(live[i], w))
    );
  if (want && typeof want === 'object')
    return (
      !!live &&
      typeof live === 'object' &&
      Object.keys(want).every((k) => holds(live[k], want[k]))
    );
  return live === want;
}

/** The same JSON, whatever the key order. */
function same(a, b) {
  const norm = (v) =>
    Array.isArray(v)
      ? v.map(norm)
      : v && typeof v === 'object'
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, norm(v[k])]),
          )
        : v;
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
}

function tmpJson(name, value) {
  const file = path.join(os.tmpdir(), `restora-${process.pid}-${name}`);
  fs.writeFileSync(
    file,
    typeof value === 'string' ? value : JSON.stringify(value),
  );
  return file;
}

// ── 1. Project: brand colours, modules, portal address ───────────────
async function project() {
  const p = read('project.json');
  say('update', `brand colours ${p.brand.main} / ${p.brand.accent}`);
  if (!dryRun)
    await norbix(
      'project',
      'set-colors',
      '--main',
      p.brand.main,
      '--accent',
      p.brand.accent,
    );
  for (const m of p.modules) {
    if (!dryRun) await norbix('module', 'enable', m, '--yes');
    say('ok', `module ${m} on`);
  }
  const url = setting('APP_URL') || p.portalUrl;
  say('update', `portal address ${url}`);
  if (!dryRun) await norbix('project', 'admin-portal', 'set-url', url);
  // Nobody signs up on their own: Ray adds his mechanics (and the live demo's
  // shared logins are made by npm run seed -- --demo-users).
  const auth = (await norbix('membership', 'settings', 'authorization')).result;
  if (auth.allowAnyoneToSignUp || !auth.inviteOnly) {
    say('update', 'public sign-up off (invite only)');
    if (!dryRun)
      await norbix(
        'membership',
        'settings',
        'authorization',
        'set',
        '--invite-only',
        'true',
        '--anyone-can-sign-up',
        'false',
      );
  } else say('ok', 'public sign-up off (invite only)');
  // Every address the app runs at may call Norbix from the browser:
  // APP_URL plus EXTRA_ORIGINS (comma list, e.g. a hosted demo's address).
  const wanted = origins(p);
  const live = ((await norbix('project', 'cors')).origins ?? []).map((o) =>
    o.replace(/\/$/, ''),
  );
  const missing = wanted.filter((o) => !live.includes(o));
  if (missing.length) {
    say('update', `allowed browser origins: + ${missing.join(', ')}`);
    if (!dryRun) await norbix('project', 'cors', 'add', ...missing);
  } else say('ok', `allowed browser origins ${wanted.join(', ')}`);
}

/** Where the app runs: APP_URL (or project.json) plus EXTRA_ORIGINS. */
function origins(p = read('project.json')) {
  return [
    setting('APP_URL') || p.portalUrl,
    ...setting('EXTRA_ORIGINS').split(','),
  ]
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

// ── 2. Collections ───────────────────────────────────────────────────
async function schemas() {
  const existing = (await norbix('db', 'schemas')).list.items;
  // cards and offers point at each other: create every collection first
  // without its references to collections that do not exist yet, then again in full
  const names = files('schemas').map((f) => read(`schemas/${f}`).name);
  const later = [];
  for (const f of files('schemas')) {
    const def = read(`schemas/${f}`);
    const found = existing.find((s) => s.schemaName === def.name);
    let data = def.schema;
    if (!found) {
      const missing = Object.entries(def.schema.properties).filter(
        ([, v]) =>
          v.source === 'collection' &&
          !existing.some((s) => s.schemaName === v.collectionId) &&
          names.indexOf(v.collectionId) > names.indexOf(def.name),
      );
      if (missing.length) {
        data = structuredClone(def.schema);
        for (const [k] of missing) delete data.properties[k];
        later.push(def);
      }
    }
    await applySchema(def, found, data);
    if (!found && !dryRun)
      existing.push(
        ...(await norbix('db', 'schemas')).list.items.filter(
          (s) => s.schemaName === def.name,
        ),
      );
  }
  for (const def of later) {
    const found = (await norbix('db', 'schemas')).list.items.find(
      (s) => s.schemaName === def.name,
    );
    if (found) await applySchema(def, found, def.schema, true);
  }
}

async function applySchema(def, found, data, quiet = false) {
  const dataFile = tmpJson(`${def.name}.schema.json`, data);
  const uiFile = tmpJson(`${def.name}.ui.json`, def.form);
  let id = found?.viewId;
  if (!found) {
    say('create', `collection ${def.name}`);
    if (dryRun) return;
    id = (
      await norbix(
        'db',
        'schema',
        'create',
        '--name',
        def.name,
        '--file',
        dataFile,
        '--ui-file',
        uiFile,
      )
    ).id;
    await norbix('db', 'schema', 'publish', id, '--yes');
  } else {
    const live = (await norbix('db', 'schema', id)).item;
    const liveData = JSON.parse(live.dataSchema?.json ?? '{}');
    if (!same(liveData, data)) {
      say('update', `collection ${def.name}`);
      if (!dryRun) {
        await norbix(
          'db',
          'schema',
          'update',
          id,
          '--file',
          dataFile,
          '--ui-file',
          uiFile,
        );
        await norbix('db', 'schema', 'publish', id, '--yes');
      }
    } else if (!quiet) say('ok', `collection ${def.name}`);
  }
  if (dryRun) return;
  await norbix(
    'db',
    'schema',
    'settings',
    'set',
    id,
    '--description',
    def.description,
    '--record-owner',
    String(def.settings.recordOwner),
    '--own-records',
    String(def.settings.ownRecords),
  );
  const l = def.list;
  const listArgs = [
    'db',
    'schema',
    'list-settings',
    'set',
    id,
    '--columns',
    l.columns.join(','),
    '--primary',
    l.primary,
  ];
  if (l.sort) listArgs.push('--sort', l.sort);
  if (l.desc) listArgs.push('--desc');
  if (l.filters) listArgs.push('--filters', l.filters.join(','));
  await norbix(...listArgs);
}

// ── 3. Roles and policies ────────────────────────────────────────────
async function roles() {
  const accountId = (await norbix('whoami')).accountId;
  const fill = (doc) =>
    JSON.parse(
      JSON.stringify(doc)
        .replaceAll('{account}', accountId)
        .replaceAll('{project}', projectId()),
    );
  const policies = (await norbix('users', 'policies')).policies;
  const roleList = (await norbix('users', 'roles')).roles;
  const ids = {};
  for (const f of files('roles')) {
    const def = read(`roles/${f}`);
    const doc = fill(def.policy.document);
    let pol = policies.find((p) => p.name === def.policy.name);
    if (!pol) {
      say('create', `policy ${def.policy.name}`);
      if (!dryRun)
        pol = {
          id: (
            await norbix(
              'users',
              'policies',
              'create',
              '--name',
              def.policy.name,
              '--description',
              def.policy.description,
              '--document',
              `@${tmpJson('policy.json', doc)}`,
            )
          ).id,
        };
    } else if (!same(pol.permissions, doc.permissions)) {
      say('update', `policy ${def.policy.name}`);
      if (!dryRun)
        await norbix(
          'users',
          'policies',
          'update',
          pol.id,
          '--document',
          `@${tmpJson('policy.json', { ...doc, pid: pol.id })}`,
        );
    } else say('ok', `policy ${def.policy.name}`);

    let role = roleList.find((r) => r.name === def.role);
    if (!role) {
      say('create', `role ${def.role}`);
      if (!dryRun)
        role = {
          viewId: (
            await norbix(
              'users',
              'roles',
              'create',
              '--name',
              def.role,
              '--description',
              def.description,
              '--policy',
              pol.id,
            )
          ).id,
        };
    } else {
      const live = (await norbix('users', 'roles', role.viewId)).role;
      if (pol && !(live.attachedPolicies ?? []).includes(pol.id)) {
        say('update', `role ${def.role}`);
        if (!dryRun)
          await norbix(
            'users',
            'roles',
            'update',
            role.viewId,
            '--policy',
            [...(live.attachedPolicies ?? []), pol.id].join(','),
          );
      } else say('ok', `role ${def.role}`);
    }
    ids[def.role] = role?.viewId ?? `<${def.role}>`;
    // A role that names a service user gets one with only this role (e.g. the
    // nightly "Demo reset"; its key is issued by hand, see docs/demo-mode.md).
    if (def.service) await ensureServiceUser(def.service, def.role);
  }
  env.OWNER_ROLE_ID = ids.Owner;
  env.MECHANIC_ROLE_ID = ids.Mechanic;
  env.DEMO_VIEWER_ROLE_ID = ids['demo-viewer'];
  env.DEMO_MANAGER_ROLE_ID = ids['demo-manager'];
  return ids;
}

// ── 4. Service users: the workflow's identity, the app's portal user ─
/** A service user with this name, made with only this role when missing. */
async function ensureServiceUser(name, role) {
  const users = (await norbix('users', 'list', '--page-size', '200')).list
    .items;
  const u = users.find(
    (x) => x.type === 'Service' && x.generalInfo?.displayName === name,
  );
  if (u) {
    say('ok', `service user ${name}`);
    return u.id;
  }
  say('create', `service user ${name} (role ${role})`);
  if (dryRun) return `<${name}>`;
  const out = await norbix(
    'users',
    'register',
    '--service',
    '--name',
    name,
    '--role',
    role,
    '--skip-default-role',
  );
  return JSON.stringify(out).match(/usr_[A-Za-z0-9]+/)[0];
}

async function serviceUsers() {
  const automation = await ensureServiceUser(
    'Board automations',
    'Board automations',
  );
  const app = await ensureServiceUser(
    'Restora web app',
    'Admin Portal Manager',
  );
  // Admin Portal Manager (Norbix's) plus "Restora app server" (reads users
  // for /api/people; setup/norbix/roles/app-server.json).
  if (!dryRun) {
    await norbix(
      'users',
      'set-roles',
      app,
      '--role',
      'Admin Portal Manager',
      '--role',
      'Restora app server',
      '--yes',
    );
    await norbix('project', 'admin-portal', 'set-service-user', app);
  }
  say('ok', '"Restora web app" has Admin Portal Manager + Restora app server');
  if (setting('API_KEY')) say('ok', 'API_KEY in .env.local');
  else if (issueKey) {
    say(
      'create',
      'an API key for "Restora web app" (written to .env.local, not printed)',
    );
    if (!dryRun) {
      const out = await norbix(
        'users',
        'api-keys',
        'issue',
        app,
        '--name',
        'Restora web app',
        '--expires-in-days',
        '90',
      );
      const key = JSON.stringify(out).match(
        /"(?:key|apiKey|value)":"([^"]{20,})"/,
      )?.[1];
      if (!key) throw new Error('The API key answer had no key.');
      env.API_KEY = key;
    }
  } else
    todo.push(
      'API_KEY: run `npm run setup -- --issue-key` (an API key for the service user "Restora web app", written to .env.local), or make one in Norbix Cloud.',
    );
  return { automation, app };
}

// ── 5. Files (card photos) ───────────────────────────────────────────
async function filesStorage() {
  const f = await norbix('files', 'integrations');
  const id = setting('FILES_INTEGRATION_ID') || f.defaultIntegrationId;
  if (id) {
    say('ok', 'files storage connected');
    env.FILES_INTEGRATION_ID = id;
  } else
    todo.push(
      'Files: connect a storage for the card photos (setup/norbix/integrations.md, "Files"). Until then a photo cannot be added.',
    );
}

// ── 6. Web search (marketplace) ──────────────────────────────────────
async function webSearch() {
  const def = read('marketplace/web-search.json');
  const conns = (await norbix('code', 'marketplace', 'connections', 'list'))
    .list.items;
  let conn = conns.find((c) => c.integrationName === def.connection.name);
  const key = setting(def.connection.keyEnv);
  const config = key ? def.connection.configWithKey : def.connection.config;
  if (!conn) {
    say(
      'create',
      `marketplace connection ${def.connection.name}${key ? ' (with your key)' : ' (no key)'}`,
    );
    if (dryRun) return '<search function>';
    const args = [
      'code',
      'marketplace',
      'connections',
      'enable',
      '--listing',
      def.connection.listing,
      '--name',
      def.connection.name,
      '--description',
      def.connection.description,
    ];
    for (const [k, v] of Object.entries(config))
      args.push('--config', `${k}=${v}`);
    if (key) args.push('--secret', `token=${key}`);
    conn = { viewId: (await norbix(...args)).id };
    await norbix('code', 'marketplace', 'connections', 'validate', conn.viewId);
  } else say('ok', `marketplace connection ${def.connection.name}`);

  const fns = (
    await norbix(
      'code',
      'marketplace',
      'functions',
      'list',
      '--connection',
      conn.viewId,
    )
  ).list.items;
  const fn = fns.find((x) => x.displayName === def.function.name);
  if (fn) {
    say('ok', `function ${def.function.name}`);
    return fn.viewId;
  }
  say('create', `function ${def.function.name}`);
  if (dryRun) return '<search function>';
  const args = [
    'code',
    'marketplace',
    'functions',
    'add',
    '--connection',
    conn.viewId,
    '--key',
    def.function.key,
    '--name',
    def.function.name,
    '--description',
    def.function.description,
    '--arguments',
    JSON.stringify(def.function.arguments),
  ];
  for (const i of def.function.inputs) args.push('--input', i);
  return (await norbix(...args)).id;
}

// ── 7. Workflows (they need the AI model) ────────────────────────────
async function workflows(fill) {
  const llms = (await norbix('ai', 'llms')).list.items.filter(
    (l) => l.isEnabled !== false,
  );
  const list = (await norbix('code', 'workflows', 'list')).list.items;
  for (const f of files('workflows')) {
    const text = fs
      .readFileSync(path.join(DIR, 'workflows', f), 'utf8')
      .replace(/\$\{([A-Z_]+)\}/g, (_, k) => fill[k] ?? `<${k}>`);
    const def = yaml.load(text);
    const usesAi = def.steps.some((s) => s.kind === 'ai.invoke');
    if (usesAi && llms.length === 0) {
      todo.push(
        `Workflow "${def.name}": needs an AI model (setup/norbix/integrations.md, "AI model"), then npm run setup again.`,
      );
      console.warn(
        `${'skipped'.padEnd(14)} workflow ${def.name} (no AI model yet)`,
      );
      continue;
    }
    const found = list.find((w) => w.name === def.name);
    if (found) {
      const live =
        (await norbix('code', 'workflows', 'get', found.workflowId)).workflow
          ?.definition ?? {};
      const strip = (d) => {
        const rest = { ...d };
        for (const k of ['workflowId', 'version', 'isEnabled']) delete rest[k];
        return rest;
      };
      if (holds(strip(live), def)) {
        say('ok', `workflow ${def.name}`);
        continue;
      }
      def.workflowId = found.workflowId;
    }
    say(found ? 'update' : 'create', `workflow ${def.name} (and its trigger)`);
    if (dryRun) continue;
    const saved = await norbix(
      'code',
      'workflows',
      'save',
      '-f',
      tmpJson('workflow.json', def),
    );
    await norbix(
      'code',
      'workflows',
      'publish',
      saved.workflow.workflowId,
      '--yes',
    );
  }
}

async function main() {
  console.warn(
    `${dryRun ? 'Dry run: nothing is changed.\n' : ''}Project ${projectId()}\n`,
  );
  await project();
  await schemas();
  await roles();
  const users = await serviceUsers();
  await filesStorage();
  const fn = await webSearch();
  await workflows({
    AUTOMATION_USER_ID: users.automation,
    SEARCH_FUNCTION_ID: fn,
    // AI searches per day for the whole project (the workflow counts them)
    AI_SEARCHES_PER_DAY: setting('DEMO_AI_STEPS_PER_DAY') || '10',
  });

  if (!dryRun) {
    saveSettings({ PROJECT_ID: projectId(), ...env });
    console.warn(
      `\n.env.local: ${Object.keys({ PROJECT_ID: 1, ...env }).join(', ')} written.`,
    );
  }
  if (todo.length) {
    console.warn('\nStill to do:');
    for (const t of todo) console.warn(`- ${t}`);
  } else console.warn('\nThe project is set up.');
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
