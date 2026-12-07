// Where npm run seed and npm run reset read and write the conference:
//
//   the Norbix CLI    by default, with your own sign-in (NORBIX_CLI_PROFILE)
//   the SDK           when NORBIX_API_KEY holds a project service user's key,
//                     e.g. the "Demo reset" key the hosted demo's nightly reset
//                     runs with (the CLI takes account keys only)
//
// The same few calls for both: count, find, insert, delete every row, hand a
// record to a login, and the review runs that still wait.

import { Norbix } from '@norbix.ai/ts';
import { norbix, settings } from './norbix.mjs';

const items = (answer) =>
  answer?.list?.items ?? answer?.items ?? (Array.isArray(answer) ? answer : []);

function cliStore() {
  return {
    kind: 'Norbix CLI',
    count: async (c) => norbix('db', 'count', c).count ?? 0,
    findAll: async (c) => items(norbix('db', 'find', c, '--page-size', '500')),
    insertMany: async (c, docs) =>
      norbix('db', 'insert-many', c, '--docs', JSON.stringify(docs)),
    insertOne: async (c, doc) => {
      const r = norbix('db', 'insert', c, '--doc', JSON.stringify(doc));
      return r.id ?? r.insertedId;
    },
    deleteAll: async (c) => norbix('db', 'delete', c, '--all', '--yes'),
    changeOwner: async (c, id, user) =>
      norbix('db', 'change-owner', c, id, '--user', user),
    waitingRuns: async (workflowId) =>
      items(
        norbix(
          'code',
          'workflows',
          'waiting',
          '--workflow',
          workflowId,
          '--limit',
          '100',
        ),
      ),
    cancelRun: async (runId) =>
      norbix('code', 'workflows', 'cancel', runId, '--yes'),
  };
}

function sdkStore() {
  const client = new Norbix({
    projectId: settings.PROJECT_ID,
    apiKey: settings.NORBIX_API_KEY,
    env: settings.ENV || undefined,
  });
  const db = client.api.database;
  return {
    kind: 'SDK with NORBIX_API_KEY',
    count: async (collectionName) =>
      (await db.count({ collectionName })).count ?? 0,
    findAll: async (collectionName) =>
      items(await db.find({ collectionName, pageSize: 500 })),
    insertMany: (collectionName, docs) =>
      db.insertMany({ collectionName, documents: JSON.stringify(docs) }),
    insertOne: async (collectionName, doc) =>
      (await db.insertOne({ collectionName, document: JSON.stringify(doc) }))
        .id,
    deleteAll: (collectionName) =>
      db.deleteMany({ collectionName, filter: '{}', allRecords: true }),
    // The demo reset hands nothing to a login (its key may not change users).
    changeOwner: async () => {},
    waitingRuns: async (workflowId) =>
      items(
        await client.api.code.getCodeWorkflowWaitingRuns({
          workflowId,
          pageSize: 100,
        }),
      ),
    cancelRun: (runId) =>
      client.api.code.cancelCodeWorkflowRun({
        runId,
        reason: 'Nightly reset of the live demo',
      }),
  };
}

/** The store to use, and in a dry run one that writes nothing. */
export function openStore({ dry = false } = {}) {
  const store = settings.NORBIX_API_KEY ? sdkStore() : cliStore();
  if (dry)
    for (const write of [
      'insertMany',
      'insertOne',
      'deleteAll',
      'changeOwner',
      'cancelRun',
    ])
      store[write] = async () => undefined;
  return store;
}
