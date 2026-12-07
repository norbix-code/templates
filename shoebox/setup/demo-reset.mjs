// The hosted live demo's reset (shoebox.norbix.io). Not needed for a cloned
// Shoebox: use `npm run reset` there.
//
//   npm run reset -- --demo                   put the shared office back to its baseline
//   npm run reset -- --demo --save-baseline   save the office as it is now as the baseline
//   add --dry-run to see what it would do
//
// It talks to Norbix through the SDK with DEMO_RESET_API_KEY (or
// NORBIX_API_KEY): the key of the service user "Demo reset" (setup/norbix/roles/demo-reset.json). The server
// runs it every night from a checkout, with no CLI sign-in and no local files:
// every setting comes from the environment (PROJECT_ID, DEMO_RESET_API_KEY, ENV,
// INBOX_WORKFLOW_ID).
//
// What a visitor can change (demo-manager) is the rows of inbox_invoices and
// bank_statements: messages, bank links, and the answer to the invoice that
// waits for Mia. The baseline (collection demo_baseline) holds every one of
// those rows as it was; the reset writes each one back as it was.
//
// The waiting invoice is special: once a visitor answered it, its workflow run
// has ended, and a row that only says "waiting" again would have nothing to
// answer. So that one row is sent in again as a new file (status "uploaded"):
// the workflow reads it again (one AI model call) and waits for Mia again.

import { Norbix } from '@norbix.ai/ts';
import { settings } from './lib/norbix.mjs';

const COLLECTIONS = ['inbox_invoices', 'bank_statements'];
const BASELINE = 'demo_baseline';
/** Fields Norbix keeps itself; never written back. */
const SYSTEM = new Set(['_id', '_meta', 'id']);

const env = { ...settings, ...process.env };

function client() {
  // The "Demo reset" key: DEMO_RESET_API_KEY first, then NORBIX_API_KEY.
  // Never the app's API_KEY, whose role may do more.
  const apiKey = env.DEMO_RESET_API_KEY || env.NORBIX_API_KEY;
  if (!env.PROJECT_ID || !apiKey) {
    throw new Error(
      'PROJECT_ID and DEMO_RESET_API_KEY (the "Demo reset" key) must be set.',
    );
  }
  if (apiKey === env.API_KEY) {
    throw new Error(
      'DEMO_RESET_API_KEY is the app\'s API_KEY: give the reset its own key (service user "Demo reset").',
    );
  }
  return new Norbix({
    projectId: env.PROJECT_ID,
    apiKey,
    env: env.ENV || undefined,
  });
}

async function findAll(db, collectionName, filter = '{}') {
  const out = [];
  for (let pageNumber = 0; ; pageNumber += 1) {
    const page = await db.find({
      collectionName,
      filter,
      pageSize: 100,
      pageNumber,
    });
    const items = page.list?.items ?? [];
    out.push(...items);
    if (!page.list?.hasMore || items.length === 0) return out;
  }
}

/** The fields of a record without the ones Norbix keeps itself. */
const fieldsOf = (row) =>
  Object.fromEntries(Object.entries(row).filter(([k]) => !SYSTEM.has(k)));

/** The same JSON text for equal values, whatever the order of their keys. */
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object')
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`)
      .join(',')}}`;
  return JSON.stringify(value ?? null);
}
const same = (a, b) => canonical(a) === canonical(b);

/** Save the shared rows as they are now. */
export async function saveBaseline({ dry }) {
  const db = client().api.database;
  const docs = [];
  for (const collection of COLLECTIONS) {
    for (const row of await findAll(db, collection)) {
      docs.push({
        collection,
        record_id: String(row._id),
        record: JSON.stringify(fieldsOf(row)),
      });
    }
  }
  console.warn(`baseline: ${docs.length} rows`);
  if (dry) return;
  // The whole baseline goes: Norbix wants that said on purpose.
  await db.deleteMany({
    collectionName: BASELINE,
    filter: '{}',
    allRecords: true,
  });
  for (let i = 0; i < docs.length; i += 50) {
    await db.insertMany({
      collectionName: BASELINE,
      documents: JSON.stringify(docs.slice(i, i + 50)),
    });
  }
  console.warn('saved');
}

/** Is the workflow run of this invoice still waiting for Mia? */
async function stillWaits(norbix, invoiceId) {
  if (!env.INBOX_WORKFLOW_ID) return false;
  const runs = await norbix.api.code.getCodeWorkflowWaitingRuns({
    workflowId: env.INBOX_WORKFLOW_ID,
    key: `invoice-${invoiceId}`,
  });
  return (runs.list?.items ?? runs.items ?? []).length > 0;
}

/**
 * The answered invoice goes in again as a new file: the workflow reads it
 * (one AI call) and waits for Mia. The baseline then names the new row.
 */
async function sendAgain(norbix, baselineDoc, record, dry) {
  const db = norbix.api.database;
  const fresh = Object.fromEntries(
    ['file_name', 'file', 'file_hash', 'received_as', 'uploaded_by', 'client']
      .filter((k) => record[k] !== undefined)
      .map((k) => [k, record[k]]),
  );
  console.warn(
    `  invoice ${record.file_name}: answered by a visitor, sent in again (1 AI reading)`,
  );
  if (dry) return;
  await db.deleteOne({
    collectionName: 'inbox_invoices',
    id: baselineDoc.record_id,
  });
  const made = await db.insertOne({
    collectionName: 'inbox_invoices',
    document: JSON.stringify({ ...fresh, status: 'uploaded' }),
  });
  const newId = made.id ?? made.result?._id;
  // The client owns their invoice (their own pages find it).
  if (record.uploaded_by) {
    await db
      .changeResponsibility({
        collectionName: 'inbox_invoices',
        id: newId,
        newResponsibleUserId: record.uploaded_by,
      })
      .catch((e) =>
        console.warn(
          `  (owner not changed: ${String(e.message).slice(0, 80)})`,
        ),
      );
  }
  // Wait (up to 3 minutes) until the reading is done, then keep the new row.
  let row;
  for (let s = 0; s < 180; s += 5) {
    await new Promise((r) => setTimeout(r, 5000));
    row = (await db.findOne({ collectionName: 'inbox_invoices', id: newId }))
      .result;
    if (row && !['uploaded', 'processing'].includes(row.status)) break;
  }
  console.warn(`  read again: ${row?.status ?? 'still reading'}`);
  await db.deleteOne({ collectionName: BASELINE, id: baselineDoc._id });
  await db.insertOne({
    collectionName: BASELINE,
    document: JSON.stringify({
      collection: 'inbox_invoices',
      record_id: String(newId),
      record: JSON.stringify(fieldsOf(row ?? { ...fresh, status: 'uploaded' })),
    }),
  });
}

/** Put every shared row back as the baseline says. */
export async function resetDemo({ dry }) {
  const norbix = client();
  const db = norbix.api.database;
  const baseline = await findAll(db, BASELINE);
  if (!baseline.length) {
    throw new Error(
      'No baseline yet: run `npm run reset -- --demo --save-baseline` once on the clean demo.',
    );
  }
  let changed = 0;
  for (const collection of COLLECTIONS) {
    const saved = baseline.filter((b) => b.collection === collection);
    const savedIds = new Set(saved.map((b) => b.record_id));
    const live = new Map(
      (await findAll(db, collection)).map((r) => [String(r._id), r]),
    );
    // Rows the baseline does not know: none should exist (a demo login may
    // not add one), but if one does, it goes.
    for (const id of live.keys()) {
      if (savedIds.has(id)) continue;
      console.warn(`  ${collection} ${id}: not in the baseline, removed`);
      changed += 1;
      if (!dry) await db.deleteOne({ collectionName: collection, id });
    }
    for (const doc of saved) {
      const record = JSON.parse(doc.record);
      const row = live.get(doc.record_id);
      if (
        collection === 'inbox_invoices' &&
        record.status === 'waiting_for_review' &&
        !(row && (await stillWaits(norbix, doc.record_id)))
      ) {
        changed += 1;
        await sendAgain(norbix, doc, record, dry);
        continue;
      }
      if (!row) {
        console.warn(`  ${collection} ${doc.record_id}: missing, not restored`);
        continue;
      }
      if (same(fieldsOf(row), record)) continue;
      console.warn(
        `  ${collection} ${record.file_name ?? doc.record_id}: put back`,
      );
      changed += 1;
      if (!dry)
        await db.replaceOne({
          collectionName: collection,
          id: doc.record_id,
          replacement: JSON.stringify(record),
        });
    }
  }
  console.warn(
    `${changed} row(s) ${dry ? 'would change' : 'changed'}; the demo logins and every other user are untouched.`,
  );
}
