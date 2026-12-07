// Where npm run seed and npm run reset write the board. Two ways, the same six
// calls:
//
//   the Norbix AI tools (default)   through the norbix CLI with your own
//                                   sign-in: the calls an AI tool connected to
//                                   the project makes (insert_record,
//                                   insert_many_records, find_records,
//                                   change_record_responsibility). Data changes
//                                   answer "requires_confirmation" first; the
//                                   second call carries confirm: true.
//   the SDK                         when NORBIX_API_KEY (or DEMO_RESET_API_KEY)
//                                   holds a project service user's key, e.g.
//                                   the "Demo reset" key the hosted demo's
//                                   nightly reset runs with (no CLI sign-in in
//                                   that container).
import fs from 'node:fs';
import { Norbix } from '@norbix.ai/ts';
import { aiTool, norbix, projectId, setting } from './lib/norbix-cli.mjs';

const PICTURES = 'setup/plan/pictures';
const PICTURE_FOLDER = 'demo-pictures';

function aiToolStore(log) {
  const confirmed = async (name, args) => {
    // The person approved the plan, so the second call carries confirm: true.
    await aiTool(name, args, log);
    return aiTool(name, { ...args, confirm: true }, log);
  };
  return {
    kind: 'the Norbix AI tools (CLI)',
    users: async () =>
      (await norbix('users', 'list', '--page-size', '200')).list.items,
    find: async (collectionName, filter) =>
      (
        await aiTool('find_records', {
          collectionName,
          filter: JSON.stringify(filter),
          pageSize: 100,
        })
      ).data.list.items,
    insertOne: (collectionName, doc) =>
      confirmed('insert_record', {
        collectionName,
        document: JSON.stringify(doc),
      }),
    insertMany: (collectionName, docs) =>
      confirmed('insert_many_records', {
        collectionName,
        documents: JSON.stringify(docs),
      }),
    giveTo: (collectionName, id, userId) =>
      aiTool(
        'change_record_responsibility',
        { collectionName, id, newResponsibleUserId: userId, confirm: true },
        log,
      ),
    deleteAll: (collectionName) =>
      norbix('db', 'delete', collectionName, '--all', '--yes'),
    /** The picture's file id; uploaded first when it is not stored yet. */
    picture: async (name) => {
      const filesId = setting('FILES_INTEGRATION_ID');
      if (!filesId) return null;
      const path = `${PICTURE_FOLDER}/${name}`;
      try {
        await norbix('files', 'info', path, '-i', filesId);
      } catch {
        await norbix(
          'files',
          'upload',
          `${PICTURES}/${name}`,
          path,
          '-i',
          filesId,
          '--content-type',
          'image/png',
        );
      }
      const body = JSON.stringify({ filesIntegrationId: filesId, path });
      return (
        await norbix('api', 'files', 'file', 'use', '--body', body, '--yes')
      ).id;
    },
  };
}

function sdkStore(apiKey) {
  const client = new Norbix({
    projectId: projectId(),
    apiKey,
    env: setting('ENV') || undefined,
    region: setting('NORBIX_REGION') || undefined,
  });
  const db = client.api.database;
  const items = (r) => r.list?.items ?? [];
  return {
    kind: 'the SDK with a service key',
    users: async () =>
      items(await client.api.membership.getUsers({ pageSize: 200 })),
    find: async (collectionName, filter) =>
      items(
        await db.find({
          collectionName,
          filter: JSON.stringify(filter),
          pageSize: 100,
        }),
      ),
    insertOne: (collectionName, doc) =>
      db.insertOne({ collectionName, document: JSON.stringify(doc) }),
    insertMany: (collectionName, docs) =>
      db.insertMany({ collectionName, documents: JSON.stringify(docs) }),
    giveTo: (collectionName, id, userId) =>
      db.changeResponsibility({
        collectionName,
        id,
        newResponsibleUserId: userId,
      }),
    deleteAll: (collectionName) =>
      db.deleteMany({ collectionName, filter: '{}', allRecords: true }),
    /** The picture's file id, when npm run seed stored it once (this key uploads nothing). */
    picture: async (name) => {
      const filesId = setting('FILES_INTEGRATION_ID');
      if (!filesId) return null;
      try {
        return (
          await client.api.files.useFile({
            filesIntegrationId: filesId,
            path: `${PICTURE_FOLDER}/${name}`,
          })
        ).id;
      } catch {
        return null;
      }
    },
  };
}

/** The store to use: the SDK when a service key is set, else the AI tools. */
export function openStore(log = []) {
  const key = setting('DEMO_RESET_API_KEY') || setting('NORBIX_API_KEY');
  return key ? sdkStore(key) : aiToolStore(log);
}

/** Every picture the plan names, for a check that they exist in the repo. */
export function pictureFiles() {
  return fs.readdirSync(PICTURES).filter((f) => f.endsWith('.png'));
}
