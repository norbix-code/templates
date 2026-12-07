// Empties invoice inboxes so a take can be recorded again.
//
//   npm run reset                     every client's inbox (the same as `-- all`)
//   npm run reset -- marcus           one client's inbox: invoices, bank statements, their files, waiting runs
//   npm run reset -- all              every client's inbox (Marcus, Tom, Sarah and the rest)
//   npm run reset -- all --refill     then the demo piles are sent again (costs model calls)
//   add --dry-run to see what would go
//   npm run reset -- --demo            the hosted live demo's reset (setup/demo-reset.mjs)
//
// An admin job, done with the Norbix CLI (your profile, see .env.example), not with the app:
// a client may not delete, and Mia may not either. Kept: the client logins,
// their company profiles, Mia's clients list and every email already sent.

import { execFileSync, spawnSync } from 'node:child_process';
import { cliFlags, settings as env } from './lib/norbix.mjs';

// The workflow "Invoice inbox"; unset while the project has no AI model yet.
const WORKFLOW = env.INBOX_WORKFLOW_ID;
const FILES = env.FILES_INTEGRATION_ID;

// The demo piles: who sends which folder when --refill is given.
const PILES = [
  ['marcus', 'demo-files/marcus'],
  ['tom', 'demo-files/tom'],
  ['sarah', 'demo-files/sarah'],
];
const STATEMENT_FILES = [
  ['marcus', 'demo-files/marcus-bank/Statement_Nov2026_2093.pdf'],
  ['sarah', 'demo-files/sarah-bank/transactions_2026-11.csv'],
];
const EMAILS = {
  marcus: env.CLIENT_1_EMAIL,
  tom: env.CLIENT_2_EMAIL,
  sarah: env.CLIENT_3_EMAIL,
};

const args = process.argv.slice(2);

// The hosted live demo has its own reset (setup/demo-reset.mjs).
if (args.includes('--demo')) {
  const { resetDemo, saveBaseline } = await import('./demo-reset.mjs');
  const dryRun = args.includes('--dry-run');
  try {
    if (args.includes('--save-baseline')) await saveBaseline({ dry: dryRun });
    else await resetDemo({ dry: dryRun });
    process.exit(0);
  } catch (e) {
    console.error(`demo reset failed: ${e.message}`);
    process.exit(1);
  }
}
// No name = every client's inbox.
const who = args.find((a) => !a.startsWith('--')) ?? 'all';
const dry = args.includes('--dry-run');
if (!who || (who !== 'all' && !EMAILS[who])) {
  console.error(
    'Usage: npm run reset -- <marcus|tom|sarah|all> [--refill] [--dry-run]',
  );
  process.exit(2);
}

function nbx(...a) {
  const out = execFileSync('norbix', [...a, ...cliFlags(), '--json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return out.trim() ? JSON.parse(out) : {};
}

function rowsOf(filter, collection = 'inbox_invoices') {
  const out = [];
  let after;
  for (;;) {
    const page = nbx(
      'db',
      'find',
      collection,
      '-f',
      JSON.stringify(filter),
      '--page-size',
      '100',
      ...(after ? ['--after', after] : []),
    );
    const items = page.list?.items ?? [];
    out.push(...items);
    if (!page.list?.hasMore || !items.length) return out;
    after = items[items.length - 1]._id;
  }
}

function loginOf(email) {
  const users = nbx('users', 'list').list?.items ?? [];
  return users.find(
    (u) => (u.email ?? '').toLowerCase() === email.toLowerCase(),
  )?.id;
}

function emptyStatements(filter, label) {
  const rows = rowsOf(filter, 'bank_statements');
  console.warn(`${label}: ${rows.length} bank statement(s)`);
  for (const r of rows) {
    for (const fileId of r.file ?? []) {
      try {
        const f = nbx('files', 'get-by-id', fileId, '-i', FILES);
        const path = f.file?.path ?? f.file?.resource?.path;
        if (path) {
          console.warn(`  delete file ${path}`);
          if (!dry) nbx('files', 'delete', path, '-i', FILES, '--yes');
        }
      } catch (e) {
        console.warn(
          `  file ${fileId}: ${String(e.stderr ?? e.message).split('\n')[0]}`,
        );
      }
    }
    console.warn(`  delete statement ${r._id} ${r.file_name}`);
    if (!dry) nbx('db', 'delete', 'bank_statements', '--id', r._id, '--yes');
  }
}

function emptyInbox(filter, label) {
  const rows = rowsOf(filter);
  console.warn(`${label}: ${rows.length} invoice row(s)`);
  for (const r of rows) {
    // a run that still waits for Mia would later write to a record that is gone
    const waiting = !WORKFLOW
      ? []
      : (nbx(
          'code',
          'workflows',
          'waiting',
          '--workflow',
          WORKFLOW,
          '--key',
          `invoice-${r._id}`,
        ).list?.items ?? []);
    for (const run of waiting) {
      console.warn(`  cancel waiting run ${run.runId}`);
      if (!dry)
        nbx(
          'code',
          'workflows',
          'cancel',
          run.runId,
          '--reason',
          'demo reset',
          '--yes',
        );
    }
    for (const fileId of r.file ?? []) {
      try {
        const f = nbx('files', 'get-by-id', fileId, '-i', FILES);
        const path = f.file?.path ?? f.file?.resource?.path;
        if (path) {
          console.warn(`  delete file ${path}`);
          if (!dry) nbx('files', 'delete', path, '-i', FILES, '--yes');
        }
      } catch (e) {
        console.warn(
          `  file ${fileId}: ${String(e.stderr ?? e.message).split('\n')[0]}`,
        );
      }
    }
    console.warn(`  delete row ${r._id} ${r.file_name} (${r.status})`);
    if (!dry) nbx('db', 'delete', 'inbox_invoices', '--id', r._id, '--yes');
  }
}

if (who === 'all') {
  emptyInbox({}, 'every client');
  emptyStatements({}, 'every client');
} else {
  const login = loginOf(EMAILS[who]);
  if (!login) throw new Error(`No login for ${EMAILS[who]}`);
  emptyInbox({ uploaded_by: login }, who);
  emptyStatements({ uploaded_by: login }, who);
}

if (args.includes('--refill') && !dry) {
  const piles = who === 'all' ? PILES : PILES.filter(([name]) => name === who);
  for (const [name, folder] of piles) {
    console.warn(`refill: ${name} sends ${folder}`);
    const r = spawnSync('node', ['scripts/demo-run.mjs', name, folder], {
      stdio: 'inherit',
    });
    if (r.status !== 0) process.exit(r.status ?? 1);
  }
  // then the bank statements, so their payments find the invoices just read
  for (const [name, file] of STATEMENT_FILES.filter(
    ([n]) => who === 'all' || n === who,
  )) {
    console.warn(`refill: ${name} sends ${file}`);
    const r = spawnSync(
      'node',
      ['scripts/demo-run.mjs', name, `--statement=${file}`],
      {
        stdio: 'inherit',
      },
    );
    if (r.status !== 0) process.exit(r.status ?? 1);
  }
}
console.warn(dry ? 'dry run: nothing changed' : 'done');
