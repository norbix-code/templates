// Where npm run seed and npm run reset read and write the clinic's records:
//
//   the Norbix CLI    by default, with your own sign-in (NORBIX_PROFILE)
//   the SDK           when NORBIX_API_KEY holds a project service user's key,
//                     e.g. the "Demo reset" key the hosted demo's nightly
//                     reset runs with (the CLI takes account keys only)
//
// Four calls are enough for both: list the users, find records, delete
// records by a filter, insert records.

import { Norbix } from '@norbix.ai/ts';
import { DRY, env, nbx } from './lib.mjs';

const items = (answer) =>
  answer?.list?.items ?? answer?.items ?? (Array.isArray(answer) ? answer : []);

function cliStore() {
  return {
    kind: 'Norbix CLI',
    users: async () => items(nbx('users', 'list', '--page-size', '200')),
    find: async (collection, filter) =>
      items(
        nbx('db', 'find', collection, '--filter', filter, '--page-size', '500'),
      ),
    deleteMany: async (collection, filter) =>
      nbx('db', 'delete', collection, '--filter', filter, '--many', '--yes'),
    insertMany: async (collection, docs) =>
      nbx('db', 'insert-many', collection, '--docs', JSON.stringify(docs)),
  };
}

function sdkStore() {
  const norbix = new Norbix({
    projectId: env.PROJECT_ID,
    apiKey: env.NORBIX_API_KEY,
    env: env.ENV || undefined,
  });
  const db = norbix.api.database;
  return {
    kind: 'SDK with NORBIX_API_KEY',
    users: async () =>
      (await norbix.api.membership.getUsers({ pageSize: 200 })).list?.items ??
      [],
    find: async (collectionName, filter) =>
      (await db.find({ collectionName, filter, pageSize: 500 })).list?.items ??
      [],
    deleteMany: (collectionName, filter) =>
      db.deleteMany({ collectionName, filter }),
    insertMany: (collectionName, docs) =>
      db.insertMany({ collectionName, documents: JSON.stringify(docs) }),
  };
}

/** The store to use; in a dry run nothing is written either way. */
export function openStore() {
  const store = env.NORBIX_API_KEY ? sdkStore() : cliStore();
  if (DRY) {
    store.deleteMany = async () => ({});
    store.insertMany = async () => ({});
  }
  return store;
}
