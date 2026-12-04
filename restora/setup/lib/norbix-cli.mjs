// The setup scripts (apply, seed, reset) call the norbix CLI. The app itself
// never uses the CLI: it talks to Norbix through the SDK.
//
// Settings come from the environment or from .env.local (then .env):
//   PROJECT_ID       your Norbix project (pr_…)              required
//   NORBIX_PROFILE   a CLI profile (norbix login --profile …)  optional
//   NORBIX_REGION    the project's region, e.g. nb-us-virginia optional
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { promisify } from 'node:util';

const run = promisify(execFile);
export const ENV_FILE = '.env.local';

function readEnvFile(file) {
  try {
    return Object.fromEntries(
      fs
        .readFileSync(file, 'utf8')
        .split('\n')
        .filter((l) => /^[A-Z_]+=/.test(l))
        .map((l) => [
          l.slice(0, l.indexOf('=')),
          l.slice(l.indexOf('=') + 1).trim(),
        ]),
    );
  } catch {
    return {};
  }
}

/** A setting from the environment, .env.local or .env (in that order). */
export function setting(name) {
  return (
    process.env[name] ||
    readEnvFile(ENV_FILE)[name] ||
    readEnvFile('.env')[name] ||
    ''
  );
}

/**
 * Writes settings into .env.local: changes the lines of these names, adds
 * the missing ones, keeps every other line. Values are never printed.
 */
export function saveSettings(values) {
  let lines = [];
  try {
    lines = fs.readFileSync(ENV_FILE, 'utf8').split('\n');
  } catch {
    lines = ['# Local settings (git-ignored). Written by npm run setup.'];
  }
  for (const [name, value] of Object.entries(values)) {
    const at = lines.findIndex((l) => l.startsWith(`${name}=`));
    if (at >= 0) lines[at] = `${name}=${value}`;
    else lines.push(`${name}=${value}`);
  }
  fs.writeFileSync(ENV_FILE, lines.join('\n').replace(/\n*$/, '\n'), {
    mode: 0o600,
  });
}

export function projectId() {
  const id = setting('PROJECT_ID');
  if (!id)
    throw new Error(
      'PROJECT_ID is missing: put your project id (pr_…) in .env.local (see .env.example).',
    );
  return id;
}

/** Runs one norbix command with --json and returns the parsed answer. */
export async function norbix(...args) {
  const full = [...args, '--json', '--project', projectId()];
  const profile = setting('NORBIX_PROFILE');
  const region = setting('NORBIX_REGION');
  if (profile) full.push('--profile', profile);
  if (region) full.push('--region', region);
  let stdout;
  try {
    ({ stdout } = await run('norbix', full, { maxBuffer: 64 * 1024 * 1024 }));
  } catch (e) {
    stdout = e.stdout;
    if (!stdout) throw e;
  }
  const answer = JSON.parse(stdout);
  if (answer.error) {
    const err = new Error(
      `norbix ${args.slice(0, 3).join(' ')}: ${answer.error.code} ${answer.error.message}`,
    );
    err.code = answer.error.code;
    throw err;
  }
  return answer;
}

/**
 * Calls one Norbix AI tool by name: the same tool, with the same arguments,
 * that an AI tool reaches through the Norbix MCP server. Tools that change data
 * answer "requires_confirmation" first; `confirm: true` is the second call,
 * made after the person approved the change.
 */
export async function aiTool(name, args, log) {
  const answer = await norbix(
    'ai',
    'tool',
    'call',
    name,
    '--args',
    JSON.stringify(args),
    '--yes',
  );
  const result = JSON.parse(answer.result);
  log?.push({ tool: name, arguments: args, answer: result });
  if (!result.ok && !result.requires_confirmation) {
    throw new Error(
      `${name}: ${JSON.stringify(result.errors ?? result).slice(0, 300)}`,
    );
  }
  return result;
}

/** Runs async jobs, at most `size` at a time. */
export async function inBatches(items, size, job) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(...(await Promise.all(items.slice(i, i + size).map(job))));
  }
  return out;
}
