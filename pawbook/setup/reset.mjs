// npm run reset: back to a clean demo clinic for a recording. The five
// collections are emptied and written again with today's dates; the test users
// are kept (none are made). Same as `npm run seed`, without new users.
//
// Not cleared: messages already sent (SMS and email campaigns stay in Norbix
// as history) and files already stored.

import { DRY } from './lib.mjs';
import { seedClinic } from './seed.mjs';

try {
  seedClinic({ withUsers: false });
  console.log(
    DRY ? '\nDry run: nothing was written.' : '\nDone: a clean demo clinic.',
  );
} catch (e) {
  console.error(`\n✗ ${e.message}`);
  process.exit(1);
}
