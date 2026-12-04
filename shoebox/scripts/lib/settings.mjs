// The local settings the scripts share: .env (the project's ids) and
// demo-logins.local (the test people's logins). Both files are git-ignored.

import { readFileSync } from 'node:fs';

function readLines(file) {
  try {
    return readFileSync(file, 'utf8').split('\n');
  } catch {
    return [];
  }
}

/** Every KEY=value of demo-logins.local, .env and .env.local (later files win). */
export const settings = Object.fromEntries(
  ['demo-logins.local', '.env', '.env.local']
    .flatMap(readLines)
    .filter((line) => line.includes('=') && !line.startsWith('#'))
    .map((line) => [
      line.slice(0, line.indexOf('=')),
      line.slice(line.indexOf('=') + 1).trim(),
    ]),
);

/** A setting the script cannot run without. */
export function required(key) {
  const value = settings[key];
  if (!value) {
    console.error(`${key} is missing in .env (see .env.example).`);
    process.exit(2);
  }
  return value;
}

/**
 * The flags every `norbix` CLI call of these scripts gets: your CLI profile
 * (NORBIX_CLI_PROFILE in .env, or the CLI's default), the project and region.
 */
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
