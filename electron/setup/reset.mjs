// npm run reset: the shop back to a clean demo state (for a take or a test).
//
//   npm run reset              delete every order, saved cart, stock alert and
//                              monthly-box subscription; load the catalogue
//                              again (stock back to the counts in
//                              setup/seed/catalog.json)
//   npm run reset -- --dry-run show what would happen, change nothing
//   npm run reset -- --demo    the hosted live demo's nightly reset
//                              (setup/reset-demo.mjs)
//
// Kept: the logins, the emails already sent (Cloud → Emails), the workflow runs.
// An admin job with the Norbix CLI, not the app: the shop itself may not delete.

// The hosted demo's nightly reset is its own small script (SDK, no CLI).
if (process.argv.includes('--demo')) {
  await import('./reset-demo.mjs');
  process.exit(0);
}
const { norbix } = await import('./lib/norbix.mjs');
const { CATALOG_COLLECTIONS, loadCatalog } = await import('./seed.mjs');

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
if (!dry) loadCatalog();
console.log(dry ? 'Dry run: nothing changed.' : 'Done: a clean shop.');
