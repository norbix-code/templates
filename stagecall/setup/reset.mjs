// npm run reset: the demo conference back to a clean state, for a take.
//
//   npm run reset              empty the six collections, stop the review runs
//                              that still wait, load the demo again
//   npm run reset -- --demo    the same for the hosted live demo, every night:
//                              changes no login (the speakers' talks get no
//                              owner) and works with a project key only:
//                              PROJECT_ID=… NORBIX_API_KEY=<the "Demo reset"
//                              service user's key> REVIEW_WORKFLOW_ID=…
//                              npm run reset -- --demo
//   add --dry-run              show what would happen, change nothing
//
// Kept: the logins, the stored slides files and every email already sent.
// An admin job (the CLI, or the SDK with NORBIX_API_KEY: setup/lib/store.mjs),
// not the app: nobody in the app may delete.
//
// Every row of the six collections goes, also the ones the demo manager added
// during the day: no visitor owns records yet (sign-up is off in the demo).
// When visitors get their own records, filter those out here.

import { loadIds, settings } from './lib/norbix.mjs';
import { openStore } from './lib/store.mjs';
import { COLLECTIONS, loadDemo } from './demo/load.mjs';

const argv = process.argv.slice(2);
const dry = argv.includes('--dry-run');
const demo = argv.includes('--demo');

try {
  const store = openStore({ dry });
  console.log(`Reset through the ${store.kind}${demo ? ' (live demo)' : ''}`);

  console.log('Stopping the review runs that still wait');
  const review =
    settings.REVIEW_WORKFLOW_ID || loadIds().workflows?.proposalReview;
  if (review) {
    const runs = await store.waitingRuns(review);
    for (const run of runs) {
      const id = run.runId ?? run.id;
      if (!dry && id) await store.cancelRun(id);
    }
    console.log(`  ${dry ? 'would stop' : 'stopped'} ${runs.length}`);
  } else console.log('  no REVIEW_WORKFLOW_ID: skipped');

  console.log('Emptying the six collections');
  for (const c of COLLECTIONS) {
    if (dry) console.log(`  would delete every ${c} row`);
    else await store.deleteAll(c);
  }

  const done = await loadDemo(store, { dry, linkLogins: !demo });
  console.log(dry ? 'Dry run: nothing changed.' : `Done: ${done}.`);
} catch (e) {
  console.error(`\n✗ ${e.message ?? e}`);
  process.exit(1);
}
