// npm run reset: the demo conference back to a clean state, for a take.
//
//   npm run reset              empty the six collections, stop the review runs
//                              that still wait, load the demo again
//   npm run reset -- --dry-run show what would happen, change nothing
//
// Kept: the logins, the stored slides files and every email already sent.
// An admin job with the Norbix CLI (setup/lib/norbix.mjs), not with the app:
// nobody in the app may delete.

import { loadIds, norbix } from './lib/norbix.mjs';
import { COLLECTIONS, loadDemo } from './demo/load.mjs';

const dry = process.argv.includes('--dry-run');
const ids = loadIds();

console.log('Emptying the six collections');
const review = ids.workflows?.proposalReview;
if (review) {
  const waiting = norbix(
    'code',
    'workflows',
    'waiting',
    '--workflow',
    review,
    '--limit',
    '100',
  );
  for (const run of waiting.list?.items ?? []) {
    const id = run.runId ?? run.id;
    if (dry) console.log(`  would stop the waiting review run ${id}`);
    else if (id) norbix('code', 'workflows', 'cancel', id, '--yes');
  }
}
for (const c of COLLECTIONS) {
  if (dry) console.log(`  would delete every ${c} record`);
  else norbix('db', 'delete', c, '--all', '--yes');
}

const done = loadDemo({ dry });
console.log(dry ? 'Dry run: nothing changed.' : `Done: ${done}.`);
