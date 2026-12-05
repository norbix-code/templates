// npm run reset: the shop back to a clean demo state (for a take or a test).
//
//   npm run reset              delete every order, saved cart, stock alert and
//                              monthly-box subscription; load the catalogue
//                              again (stock back to the counts in
//                              setup/seed/catalog.json), then set the
//                              market prices again (npm run prices)
//   npm run reset -- --dry-run show what would happen, change nothing
//
// Kept: the logins, the emails already sent (Cloud → Emails), the workflow runs.
// An admin job with the Norbix CLI, not the app: the shop itself may not delete.

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { ROOT, norbix } from './lib/norbix.mjs';
import { CATALOG_COLLECTIONS, loadCatalog } from './seed.mjs';

const dry = process.argv.includes('--dry-run');
const SHOP_DATA = [
  'orders',
  'cart_recoveries',
  'stock_alerts',
  'subscriptions',
];

for (const c of [...SHOP_DATA, ...CATALOG_COLLECTIONS]) {
  if (dry) console.log(`  would delete every ${c} record`);
  else {
    norbix('db', 'delete', c, '--all', '--yes');
    console.log(`  emptied ${c}`);
  }
}
if (!dry) {
  loadCatalog();
  spawnSync(process.execPath, [path.join(ROOT, 'setup/prices.mjs')], {
    stdio: 'inherit',
  });
}
console.log(dry ? 'Dry run: nothing changed.' : 'Done: a clean shop.');
