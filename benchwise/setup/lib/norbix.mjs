// What the setup scripts share: the local settings (.env.local, then .env,
// then demo-logins.local) and one way to call the Norbix CLI.
//
// Every CLI call gets your profile (NORBIX_CLI_PROFILE), the project
// (PROJECT_ID) and the region (NORBIX_REGION), so no script holds an id.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const FILES = ['demo-logins.local', '.env', '.env.local'];

function readLines(file) {
  return existsSync(file) ? readFileSync(file, 'utf8').split('\n') : [];
}

/** Every KEY=value of the local files (later files win). */
export const settings = Object.fromEntries(
  FILES.flatMap(readLines)
    .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
    .map((line) => [
      line.slice(0, line.indexOf('=')).trim(),
      line.slice(line.indexOf('=') + 1).trim(),
    ]),
);

export function required(key) {
  const value = settings[key];
  if (!value) {
    console.error(
      `${key} is missing: put it in .env.local (see .env.example).`,
    );
    process.exit(2);
  }
  return value;
}

/** The flags every `norbix` call gets. */
export function cliFlags() {
  return [
    ...(settings.NORBIX_CLI_PROFILE
      ? ['--profile', settings.NORBIX_CLI_PROFILE]
      : []),
    '--project',
    required('PROJECT_ID'),
    '--region',
    settings.NORBIX_REGION || 'nb-us-virginia',
  ];
}

/** Runs one `norbix` command and returns its JSON answer; throws with the CLI's own message. */
export function nbx(...args) {
  // a last plain object is extra environment for the CLI (e.g. a password, so it is not on the command line)
  const extraEnv = typeof args.at(-1) === 'object' ? args.pop() : {};
  try {
    const out = execFileSync('norbix', [...args, ...cliFlags(), '--json'], {
      env: { ...process.env, ...extraEnv },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 64 * 1024 * 1024,
    });
    return out.trim() ? JSON.parse(out) : {};
  } catch (error) {
    const text = `${error.stdout ?? ''}${error.stderr ?? ''}`;
    let message = text.trim().split('\n').slice(0, 6).join('\n');
    try {
      const parsed = JSON.parse(error.stdout);
      message = parsed.error?.message ?? message;
    } catch {
      /* not JSON */
    }
    const e = new Error(`norbix ${args.slice(0, 3).join(' ')}: ${message}`);
    e.cli = text;
    throw e;
  }
}

/** The items of a list answer, whatever its wrapper. */
export function itemsOf(res) {
  return res?.list?.items ?? res?.items ?? [];
}

/** Writes KEY=value lines into .env.local, keeping every other line. */
export function saveEnv(values, file = '.env.local') {
  const lines = readLines(file);
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null) continue;
    const at = lines.findIndex((l) => l.startsWith(`${key}=`));
    if (at >= 0) lines[at] = `${key}=${value}`;
    else lines.push(`${key}=${value}`);
    settings[key] = String(value);
  }
  writeFileSync(
    file,
    `${lines.filter((l, i) => l || i < lines.length - 1).join('\n')}\n`,
    { mode: 0o600 },
  );
}
