// What the setup scripts share: your settings (.env / .env.local), the Norbix
// CLI, the ids of what setup made (setup/ids.local.json) and the definition
// files in setup/norbix. The app never uses any of this: it talks to Norbix
// through the SDK.

import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

export const SETUP = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const ROOT = path.dirname(SETUP);
export const DEFINITION = path.join(SETUP, 'norbix');
const IDS = path.join(SETUP, 'ids.local.json');

// ── settings ─────────────────────────────────────────────────────────────────

function readEnvFile(file) {
  try {
    return readFileSync(path.join(ROOT, file), 'utf8')
      .split('\n')
      .filter((l) => /^[A-Z0-9_]+=/.test(l))
      .map((l) => [
        l.slice(0, l.indexOf('=')),
        l.slice(l.indexOf('=') + 1).trim(),
      ]);
  } catch {
    return [];
  }
}

/** demo-logins.local, .env, .env.local, then the shell's own variables (later wins). */
export const settings = {
  ...Object.fromEntries(
    ['demo-logins.local', '.env', '.env.local'].flatMap(readEnvFile),
  ),
  ...Object.fromEntries(
    Object.entries(process.env).filter(([k]) =>
      /^(PROJECT_ID|NORBIX_CLI_PROFILE|NORBIX_REGION|NORBIX_ENV|APP_URL|FILES_BUCKET|AWS_PROFILE|SENDGRID_FROM|SENDGRID_NAME|STAFF_EMAIL|PAYMENT_TEST_MODE)$/.test(
        k,
      ),
    ),
  ),
};

/** The file the ids go to: .env.local when you made one, else .env. */
export const ENV_FILE = existsSync(path.join(ROOT, '.env.local'))
  ? '.env.local'
  : '.env';

export function required(key, hint = 'see .env.example') {
  const value = settings[key];
  if (!value) {
    console.error(`${key} is missing (${hint}).`);
    process.exit(2);
  }
  return value;
}

/** Sets KEY=value lines in the env file, keeping every other line. */
/** The hosted live demo's values (git-ignored): what the server's secret is made from. */
export const DEMO_ENV_FILE = 'demo-deploy.env.local';

/** KEY=value lines of a file in the project folder, as an object. */
export const readEnv = (name) => Object.fromEntries(readEnvFile(name));

export function writeEnv(values, name = ENV_FILE) {
  const file = path.join(ROOT, name);
  const lines = existsSync(file) ? readFileSync(file, 'utf8').split('\n') : [];
  const kept = lines.filter((l) => !(l.split('=')[0] in values) && l !== '');
  const added = Object.entries(values)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${v}`);
  writeFileSync(file, [...kept, ...added].join('\n') + '\n');
}

// ── the CLI ──────────────────────────────────────────────────────────────────

export function cliFlags() {
  return [
    ...(settings.NORBIX_CLI_PROFILE
      ? ['--profile', settings.NORBIX_CLI_PROFILE]
      : []),
    '--project',
    required('PROJECT_ID'),
    '--region',
    settings.NORBIX_REGION || 'nb-us-virginia',
    ...(settings.NORBIX_ENV ? ['--env', settings.NORBIX_ENV] : []),
  ];
}

export class NorbixError extends Error {
  constructor(command, error) {
    super(
      `norbix ${command.slice(0, 4).join(' ')}: ${error.code ?? ''} ${error.message ?? ''}`,
    );
    this.code = error.code;
    this.errors = error.errors ?? [];
  }
}

/** Runs `norbix <args> --json` for this project and returns the parsed answer. */
export function norbix(...args) {
  return norbixWith(cliFlags(), ...args);
}

/** The same with your own CLI flags. */
export function norbixWith(flags, ...args) {
  const run = spawnSync('norbix', [...args, ...flags, '--json'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  const out = run.stdout.trim();
  let answer;
  try {
    answer =
      out.startsWith('{') || out.startsWith('[')
        ? JSON.parse(out)
        : { text: out };
  } catch {
    answer = { text: out };
  }
  if (answer?.error) throw new NorbixError(args, answer.error);
  if (run.status !== 0 && !out)
    throw new NorbixError(args, {
      message: run.stderr.trim() || `exit ${run.status}`,
    });
  return answer;
}

/** The same, for a command whose output is plain text (not JSON). */
export function norbixText(...args) {
  return execFileSync('norbix', [...args, ...cliFlags()], { encoding: 'utf8' });
}

/** The items of a list answer, whatever its shape. */
export function itemsOf(answer) {
  if (Array.isArray(answer)) return answer;
  for (const key of [
    'list',
    'items',
    'roles',
    'policies',
    'users',
    'templates',
    'tasks',
  ]) {
    const v = answer?.[key];
    if (Array.isArray(v)) return v;
    if (Array.isArray(v?.items)) return v.items;
  }
  return [];
}

const NAME_KEYS = [
  'name',
  'displayName',
  'schemaName',
  'taxonomyName',
  'templateName',
  'integrationName',
  'slug',
  'taxonomySlug',
];

/** The id of an item: viewId, id or the first value that looks like one. */
export function idOf(item, prefix) {
  for (const v of [
    item.viewId,
    item.id,
    item.workflowId,
    item.taskId,
    item.integrationId,
  ])
    if (
      typeof v === 'string' &&
      (!prefix || v.startsWith(prefix) || v.includes(prefix))
    )
      return v;
  return firstId(item, prefix);
}

/** The first string in an answer that starts with (or, for role ids, contains) prefix. */
export function firstId(answer, prefix) {
  let found;
  JSON.stringify(answer, (_k, v) => {
    if (
      !found &&
      typeof v === 'string' &&
      (v.startsWith(prefix) || (prefix === '_nr_' && v.includes('_nr_')))
    )
      found = v;
    return v;
  });
  return found;
}

/** The item called `name` in a list answer, or undefined. */
export function findNamed(answer, name) {
  return itemsOf(answer).find((item) =>
    NAME_KEYS.some((k) => item[k] === name),
  );
}

// ── ids of what setup made ───────────────────────────────────────────────────

export function loadIds() {
  return existsSync(IDS) ? JSON.parse(readFileSync(IDS, 'utf8')) : {};
}

export function saveIds(ids) {
  writeFileSync(IDS, JSON.stringify(ids, null, 2) + '\n');
}

/** Sets ids["a.b.c"] = value. */
export function setIn(ids, key, value) {
  const parts = key.split('.');
  let node = ids;
  for (const p of parts.slice(0, -1)) node = node[p] ??= {};
  node[parts.at(-1)] = value;
}

export function getIn(ids, key) {
  return key.split('.').reduce((node, p) => node?.[p], ids);
}

// ── definition files ─────────────────────────────────────────────────────────

export const readJson = (rel) =>
  JSON.parse(readFileSync(path.join(DEFINITION, rel), 'utf8'));
export const readText = (rel) =>
  readFileSync(path.join(DEFINITION, rel), 'utf8');
export const readYaml = (rel) => yaml.load(readText(rel));

/**
 * Fills the ${…} placeholders of a definition (a workflow, a schema) with the
 * ids of this project. Returns the filled copy and the placeholders no id was
 * found for.
 */
export function fillPlaceholders(definition, ids) {
  const missing = new Set();
  const text = JSON.stringify(definition).replace(
    /\$\{([A-Za-z.]+)\}/g,
    (_m, key) => {
      const value = getIn(ids, key);
      if (typeof value !== 'string' || !value) {
        missing.add(key);
        return '';
      }
      return value;
    },
  );
  return { workflow: JSON.parse(text), missing: [...missing] };
}

export const hash = (value) =>
  createHash('sha256')
    .update(typeof value === 'string' ? value : JSON.stringify(value))
    .digest('hex')
    .slice(0, 16);

/** True when every key of `mine` has the same value in `live` (live may hold more). */
export function covers(live, mine) {
  if (mine === null) return live === null || live === undefined;
  if (typeof mine !== 'object') return live === mine;
  if (Array.isArray(mine))
    return (
      Array.isArray(live) &&
      live.length === mine.length &&
      mine.every((v, i) => covers(live[i], v))
    );
  if (!live || typeof live !== 'object') return false;
  return Object.entries(mine).every(([k, v]) => covers(live[k], v));
}
