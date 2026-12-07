// npm run reset (or npm run reset -- --demo, what the hosted demo runs every
// night): the shared clinic back to its starting state, with today's dates.
// Only shared rows are replaced: owners, pets and visits without a record
// owner. A visitor's own records (with an owner) are never touched, and the
// catalog (treatments, products) is kept, because visits point at it. The
// test users are kept and none are made.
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
