// npm run reset (or npm run reset -- --demo, what the hosted demo runs every
// night): the shared clinic back to its starting state, with today's dates.
// Only shared rows are replaced: owners, pets and visits without a record
// owner. A visitor's own records (with an owner) are never touched, and the
// catalog (treatments, products) is kept, because visits point at it. The
// test users are kept and none are made.
//
// With --demo it changes no user (the demo reset's own key may not), so the
// server can run it with NORBIX_API_KEY set to the "Demo reset" service
// user's key (DEMO_RESET_API_KEY in demo-deploy.env.local) and no CLI profile.
//
// Not cleared: messages already sent (SMS and email campaigns stay in Norbix
// as history) and files already stored.

import { DRY, flag } from './lib.mjs';
import { seedClinic } from './seed.mjs';

try {
  await seedClinic({ withUsers: false, demo: flag('--demo') });
  console.log(
    DRY ? '\nDry run: nothing was written.' : '\nDone: a clean demo clinic.',
  );
} catch (e) {
  console.error(`\n✗ ${e.message}`);
  process.exit(1);
}
