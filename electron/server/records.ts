// Reading and writing records with the SDK, in the few shapes the shop needs.

import type { Norbix } from '@norbix.ai/ts';

export type Row = Record<string, unknown>;

/** Every record that matches (pages of 100 until the end). */
export async function findAll(
  client: Norbix,
  collection: string,
  filter: Row = {},
): Promise<Row[]> {
  const rows: Row[] = [];
  let startingAfter: string | undefined;
  for (let page = 0; page < 50; page++) {
    const answer = await client.collection<Row>(collection).find({
      filter: JSON.stringify(filter),
      pagingArgs: {
        pageSize: 100,
        ...(startingAfter ? { startingAfter } : {}),
      },
    });
    const list = answer.list as
      { items?: Row[]; hasMore?: boolean; startingAfter?: string } | undefined;
    rows.push(...(list?.items ?? []));
    if (!list?.hasMore || !list.startingAfter) break;
    startingAfter = list.startingAfter;
  }
  return rows;
}

/** At most `limit` records, newest first. */
export async function findSome(
  client: Norbix,
  collection: string,
  filter: Row,
  limit = 20,
): Promise<Row[]> {
  return client.collection<Row>(collection).findItems({
    filter: JSON.stringify(filter),
    pagingArgs: { pageSize: limit },
    sortBy: '_id',
    sortOrder: -1,
  });
}

export async function findFirst(
  client: Norbix,
  collection: string,
  filter: Row,
): Promise<Row | undefined> {
  const rows = await client.collection<Row>(collection).findItems({
    filter: JSON.stringify(filter),
    pagingArgs: { pageSize: 1 },
  });
  return rows[0];
}

export async function insert(
  client: Norbix,
  collection: string,
  document: Row,
): Promise<string> {
  const answer = await client
    .collection(collection)
    .insertOne({ document: JSON.stringify(document) });
  return String((answer as { id?: string }).id ?? '');
}

/**
 * Sets fields of one record. With `condition`, Norbix writes only when the
 * record still matches it, and throws otherwise (no lost updates).
 */
export async function update(
  client: Norbix,
  collection: string,
  id: string,
  fields: Row,
  condition?: Row,
): Promise<void> {
  await client.collection(collection).updateOne({
    id,
    update: JSON.stringify(fields),
    ...(condition ? { condition: JSON.stringify(condition) } : {}),
  });
}
