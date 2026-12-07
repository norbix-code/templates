// npm run reset -- --demo: the hosted live demo back to its starting state.
// The server runs it every night.
//
// It talks to Norbix through the SDK with the key of the service user "Demo
// reset" (role setup/norbix/roles/demo-reset.json), because it runs in a
// container with no CLI sign-in, no .env.local and no setup/ids.local.json.
// Everything it needs comes from the environment:
//
//   PROJECT_ID          the Norbix project
//   DEMO_RESET_API_KEY  the "Demo reset" key (else NORBIX_API_KEY is used)
//   NORBIX_ENV          optional
//   DEMO_STOCK          units of every SKU after the reset (default 500)
//
// What it does, and nothing else:
//   - deletes guest orders with their saved carts, and every stock alert;
//   - puts every SKU back to DEMO_STOCK units.
// It leaves alone: the catalogue, the logins, and the orders and monthly-box
// subscriptions of people with an account of their own.
//
//   npm run reset -- --demo --dry-run     counts only, changes nothing

import { randomUUID } from 'node:crypto';
import { Norbix } from '@norbix.ai/ts';

const env = process.env;
const dry = process.argv.includes('--dry-run');
// The reset's own key wins: the shop server's key may not delete.
const apiKey = env.DEMO_RESET_API_KEY || env.NORBIX_API_KEY;
if (!env.PROJECT_ID || !apiKey) {
  console.error(
    'PROJECT_ID and DEMO_RESET_API_KEY (the "Demo reset" key) are needed.',
  );
  process.exit(2);
}
const stockUnits = Number(env.DEMO_STOCK || 500);
if (!Number.isInteger(stockUnits) || stockUnits < 1) {
  console.error('DEMO_STOCK must be a whole number above 0.');
  process.exit(2);
}

const norbix = new Norbix(
  { projectId: env.PROJECT_ID, apiKey, env: env.NORBIX_ENV || undefined },
  { envSource: {} },
);
const idOf = (row) => row._id?.$oid ?? row._id ?? row.id;

async function findAll(collection, filter = {}) {
  const rows = [];
  let startingAfter;
  for (let page = 0; page < 200; page++) {
    const { list } = await norbix.collection(collection).find({
      filter: JSON.stringify(filter),
      pagingArgs: {
        pageSize: 100,
        ...(startingAfter ? { startingAfter } : {}),
      },
    });
    rows.push(...(list?.items ?? []));
    if (!list?.hasMore || !list.startingAfter) break;
    startingAfter = list.startingAfter;
  }
  return rows;
}

async function deleteRows(collection, rows) {
  if (!dry)
    for (const row of rows)
      await norbix.collection(collection).deleteOne({ id: idOf(row) });
  console.log(
    `  ${dry ? 'would delete' : 'deleted'} ${rows.length} ${collection}`,
  );
}

try {
  console.log(
    `Demo reset of ${env.PROJECT_ID}${dry ? ' (dry run: nothing is changed)' : ''}`,
  );
  // Guest orders only: an order of someone's own account is theirs.
  const orders = await findAll('orders', { has_account: { $ne: true } });
  const gone = new Set(orders.map((o) => String(idOf(o))));
  const carts = (await findAll('cart_recoveries')).filter((c) =>
    gone.has(String(c.order)),
  );
  await deleteRows('cart_recoveries', carts);
  await deleteRows('orders', orders);
  await deleteRows('stock_alerts', await findAll('stock_alerts'));

  const stock = (await findAll('stock')).filter(
    (s) => s.available !== stockUnits,
  );
  if (!dry)
    for (const row of stock)
      await norbix.collection('stock').updateOne({
        id: idOf(row),
        update: JSON.stringify({
          available: stockUnits,
          revision: randomUUID(),
        }),
      });
  console.log(
    `  ${dry ? 'would set' : 'set'} ${stock.length} SKUs to ${stockUnits} units`,
  );
  console.log(dry ? 'Dry run: nothing changed.' : 'Done: the demo is clean.');
} catch (error) {
  console.error(`Demo reset failed: ${error.message}`);
  process.exit(1);
}
