// Mia's reads, from the library's own hooks: every client, every invoice,
// every statement, the category names and the clients' login state.
// A client may not read these; they are used on Mia's pages only.

import { useMemo } from 'react';
import { useFindCollectionQuery, useFindTermsQuery } from '@/services/norbix';
import { useGetClientLoginsQuery } from '@/services/portalApi';
import {
  CATEGORY_TAXONOMY,
  COLLECTIONS,
  isOnItsWay,
  type ClientProfile,
  type Invoice,
  type OfficeClient,
  type Statement,
} from '../types';

const PAGE = 100;
/** While something is on its way the lists are read again every 2 seconds, else every 20. */
export const FAST_POLL = 2000;
export const SLOW_POLL = 20000;

function itemsOf<T>(data: unknown): T[] {
  return ((data as { list?: { items?: unknown[] } } | undefined)?.list?.items ??
    []) as T[];
}

/** Every client's invoices (newest first); polled faster while a file is being read. */
export function useAllInvoices(keepFast = false) {
  const query = useFindCollectionQuery(
    { collectionName: COLLECTIONS.invoices, pageSize: PAGE },
    { pollingInterval: keepFast ? FAST_POLL : SLOW_POLL, refetchOnFocus: true },
  );
  const invoices = useMemo(
    () =>
      [...itemsOf<Invoice>(query.data)].sort(
        (a, b) => (b._meta?.createdOn ?? 0) - (a._meta?.createdOn ?? 0),
      ),
    [query.data],
  );
  const moving = invoices.some((i) => isOnItsWay(i.status));
  // A second subscription with the fast interval while files move; RTK Query
  // keeps the shortest interval of all subscribers.
  useFindCollectionQuery(
    { collectionName: COLLECTIONS.invoices, pageSize: PAGE },
    { pollingInterval: moving ? FAST_POLL : 0, skip: !moving },
  );
  return { ...query, invoices };
}

/** Every client's bank statements; polled faster while one is being read. */
export function useAllStatements() {
  const query = useFindCollectionQuery(
    { collectionName: COLLECTIONS.statements, pageSize: PAGE },
    { pollingInterval: SLOW_POLL, refetchOnFocus: true },
  );
  const statements = useMemo(
    () =>
      [...itemsOf<Statement>(query.data)].sort(
        (a, b) => (b._meta?.createdOn ?? 0) - (a._meta?.createdOn ?? 0),
      ),
    [query.data],
  );
  const moving = statements.some((s) => isOnItsWay(s.status));
  useFindCollectionQuery(
    { collectionName: COLLECTIONS.statements, pageSize: PAGE },
    { pollingInterval: moving ? FAST_POLL : 0, skip: !moving },
  );
  return { ...query, statements };
}

/** Client record id → client. */
export function useClientsById(): Record<string, OfficeClient> {
  const { data } = useFindCollectionQuery({
    collectionName: COLLECTIONS.clients,
    pageSize: PAGE,
  });
  return useMemo(
    () =>
      Object.fromEntries(itemsOf<OfficeClient>(data).map((c) => [c._id, c])),
    [data],
  );
}

/** Category term id → name. */
export function useCategoryNames(): Record<string, string> {
  const { data } = useFindTermsQuery({
    taxonomyName: CATEGORY_TAXONOMY,
    pageSize: PAGE,
  });
  return useMemo(() => {
    const names: Record<string, string> = {};
    for (const t of itemsOf<{ _id?: string; id?: string; name?: string }>(
      data,
    )) {
      const id = t._id ?? t.id;
      if (id) names[id] = t.name ?? '';
    }
    return names;
  }, [data]);
}

export interface ClientRow {
  client: OfficeClient;
  /** The login's state: Invited, Registered, …; null before an invitation. */
  status: string | null;
  profile: ClientProfile | null;
}

/**
 * Mia's client list: the clients with a login (joined or invited), their
 * login's state and what they wrote about their company. The project also
 * holds older example rows without a login; they are not listed.
 */
export function useClientRows() {
  const clients = useFindCollectionQuery({
    collectionName: COLLECTIONS.clients,
    pageSize: PAGE,
  });
  const profiles = useFindCollectionQuery({
    collectionName: COLLECTIONS.profiles,
    pageSize: PAGE,
  });
  // Read by the app's server (app/api/client-logins), so no login needs the
  // right to list every user.
  const users = useGetClientLoginsQuery();

  const rows = useMemo<ClientRow[]>(() => {
    const statusOf = new Map(
      (users.data?.logins ?? []).map((u) => [u.id, u.status]),
    );
    const profileOf = new Map(
      itemsOf<ClientProfile>(profiles.data).map((p) => [p.login ?? '', p]),
    );
    return itemsOf<OfficeClient>(clients.data)
      .filter((c) => !!c.login)
      .map((client) => ({
        client,
        status: statusOf.get(client.login ?? '') ?? null,
        profile: profileOf.get(client.login ?? '') ?? null,
      }))
      .sort((a, b) => a.client.name.localeCompare(b.client.name));
  }, [clients.data, profiles.data, users.data]);

  return {
    rows,
    isLoading: clients.isLoading,
    error: clients.error ?? profiles.error,
  };
}
