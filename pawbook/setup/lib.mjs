// Shared by setup/apply.mjs, seed.mjs and reset.mjs: the settings (.env.local),
// the Norbix CLI, and the ids of what was made (setup/.state.json, git-ignored).

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SETUP = dirname(fileURLToPath(import.meta.url));
export const ROOT = dirname(SETUP);
export const NORBIX = join(SETUP, 'norbix');
const STATE = join(SETUP, '.state.json');
export const ENV_FILE = join(ROOT, '.env.local');

/** KEY=value lines of a file, as an object ({} when the file is missing). */
export function readEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const i = line.indexOf('=');
    if (i > 0 && !line.trimStart().startsWith('#'))
      out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

/** Set some KEY=value lines in .env.local, keeping the others. */
export function writeEnv(values) {
  const lines = existsSync(ENV_FILE)
    ? readFileSync(ENV_FILE, 'utf8').split('\n')
    : [];
  const kept = lines.filter((l) => l && !(l.split('=')[0] in values));
  const added = Object.entries(values)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${v}`);
  writeFileSync(ENV_FILE, [...kept, ...added].join('\n') + '\n');
}

/** The settings: the process environment wins over .env.local. */
export const env = { ...readEnvFile(ENV_FILE), ...process.env };

export const args = process.argv.slice(2);
export const DRY = args.includes('--dry-run');
export const flag = (name) => args.includes(name);
export const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

export function need(name, why) {
  if (!env[name]) {
    console.error(
      `✗ ${name} is not set (${why}). Put it in .env.local; see .env.example.`,
    );
    process.exit(2);
  }
  return env[name];
}

// ── state: the ids of what was made ─────────────────────────────────
export const state = existsSync(STATE)
  ? JSON.parse(readFileSync(STATE, 'utf8'))
  : {};
export function keep(path, value) {
  let node = state;
  const keys = path.split('.');
  for (const k of keys.slice(0, -1)) node = node[k] ??= {};
  node[keys.at(-1)] = value;
  if (!DRY) writeFileSync(STATE, JSON.stringify(state, null, 2) + '\n');
}
export const get = (path) => path.split('.').reduce((n, k) => n?.[k], state);

/** Replace every ${a.b} in a text with the id kept under a.b. */
export function fill(text) {
  return text.replace(/\$\{([\w.]+)\}/g, (_, p) => {
    const v = get(p);
    if (!v) {
      if (DRY) return `<${p}>`;
      throw new Error(`no id for \${${p}}: run the step that makes it first`);
    }
    return v;
  });
}

// ── the Norbix CLI ──────────────────────────────────────────────────
function cliFlags() {
  const f = [
    '--project',
    need('PROJECT_ID', 'the Norbix project, pr_…'),
    '--region',
    env.NORBIX_REGION || 'nb-us-virginia',
  ];
  if (env.NORBIX_PROFILE) f.push('--profile', env.NORBIX_PROFILE);
  return f;
}

/** Run `norbix <cmd> --json` and return the answer. Throws with Norbix's message. */
export function nbx(...cmd) {
  const run = spawnSync('norbix', [...cmd, ...cliFlags(), '--json'], {
    encoding: 'utf8',
    maxBuffer: 64 << 20,
  });
  const out = (run.stdout || '').trim();
  let data;
  try {
    data =
      out.startsWith('{') || out.startsWith('[')
        ? JSON.parse(out)
        : { text: out };
  } catch {
    data = { text: out };
  }
  if (run.status !== 0 || data?.error) {
    const msg = data?.error?.message || run.stderr?.trim() || out;
    throw new Error(`norbix ${cmd.slice(0, 4).join(' ')}…: ${msg}`);
  }
  return data;
}

/** A change: printed, and only made without --dry-run. */
export function change(what, ...cmd) {
  console.log(`  ${DRY ? 'would' : '→'} ${what}`);
  return DRY ? {} : nbx(...cmd);
}

/** Every string in an answer that starts with prefix, in order. */
export function idsIn(data, prefix) {
  const found = [];
  const walk = (x) => {
    if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === 'object') Object.values(x).forEach(walk);
    else if (
      typeof x === 'string' &&
      (x.startsWith(prefix) || (prefix === '_nr_' && x.includes('_nr_')))
    )
      found.push(x);
  };
  walk(data);
  return found;
}
export const firstId = (data, prefix) =>
  idsIn(data, prefix)[0] ?? (DRY ? `<new ${prefix}>` : null);

const NAME_KEYS = [
  'name',
  'displayName',
  'schemaName',
  'templateName',
  'integrationName',
  'taskName',
];
/** The id of the item called `name` in a list answer, or null. */
export function findNamed(listCmd, name, prefix) {
  let hit = null;
  const walk = (x) => {
    if (hit) return;
    if (Array.isArray(x)) return x.forEach(walk);
    if (x && typeof x === 'object') {
      if (NAME_KEYS.some((k) => x[k] === name))
        hit = idsIn(x, prefix)[0] ?? null;
      if (!hit) Object.values(x).forEach(walk);
    }
  };
  walk(nbx(...listCmd));
  return hit;
}

export const step = (title) => console.log(`\n▸ ${title}`);

/** `aws …` with the profile and region from .env.local. */
export function aws(...cmd) {
  const base = [
    '--profile',
    env.AWS_PROFILE || 'default',
    '--region',
    env.AWS_REGION || 'us-east-1',
  ];
  return execFileSync('aws', [...base, ...cmd], { encoding: 'utf8' });
}
