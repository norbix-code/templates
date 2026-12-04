/* eslint-disable no-console -- a command-line script: it prints what it does */
// npm run reset — back to a clean demo (for a recording or a new test).
//
//   npm run reset                    empties interviews, applications, candidates and their CV files,
//                                    cancels the triage runs that still wait for a lead, and adds the
//                                    four upcoming projects again
//   npm run reset -- --cvs [--only 5]  then sends the demo CVs again (see seed.mjs; costs model calls)
//   add --dry-run to see what would go
//
// Kept: the logins, the emails already sent, the workflows, templates and settings.

import { itemsOf, nbx, settings } from './lib/norbix.mjs';
import { seedProjects, sendCvs } from './seed.mjs';

const args = process.argv.slice(2);
const DRY = args.includes('--dry-run');
const FILES = settings.FILES_INTEGRATION_ID;
const WORKFLOW = settings.TRIAGE_WORKFLOW_ID;

function all(collection) {
  const out = [];
  let after;
  for (;;) {
    const page = nbx(
      'db',
      'find',
      collection,
      '--page-size',
      '100',
      ...(after ? ['--after', after] : []),
    );
    const items = itemsOf(page);
    out.push(...items);
    if (!page.list?.hasMore || !items.length) return out;
    after = items[items.length - 1]._id;
  }
}

function empty(collection) {
  const rows = all(collection);
  console.log(
    `${DRY ? 'would delete' : 'delete'} ${collection}: ${rows.length} row(s)`,
  );
  if (!DRY && rows.length) nbx('db', 'delete', collection, '--all', '--yes');
  return rows;
}

// Runs that still wait for a lead would later write to records that are gone.
if (WORKFLOW) {
  for (const run of itemsOf(
    nbx('code', 'workflows', 'waiting', '--workflow', WORKFLOW),
  )) {
    console.log(`${DRY ? 'would cancel' : 'cancel'} waiting run ${run.runId}`);
    if (!DRY)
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
}
empty('interviews');
for (const a of empty('applications')) {
  for (const fileId of a.cv ?? []) {
    if (DRY || !FILES) continue;
    try {
      const f = nbx('files', 'get-by-id', fileId, '-i', FILES);
      const path = f.file?.path ?? f.file?.resource?.path;
      if (path) nbx('files', 'delete', path, '-i', FILES, '--yes');
    } catch {
      console.log(`  file ${fileId}: already gone`);
    }
  }
}
empty('candidates');
empty('projects');
seedProjects();
if (args.includes('--cvs') || args.includes('--refill')) {
  const at = args.indexOf('--only');
  await sendCvs(at >= 0 ? Number(args[at + 1]) : undefined);
}
console.log(DRY ? 'dry run: nothing changed' : 'done');
