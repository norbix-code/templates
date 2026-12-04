// The signed-in client's own reads: their invoices and bank statements, read
// again every 2 seconds while one is on its way (else every 20).

import { useOwnInvoicesQuery, useOwnStatementsQuery } from '../api/inboxApi';
import { isOnItsWay } from '../types';
import { FAST_POLL, SLOW_POLL } from './useOfficeData';

/** keepFast: also poll fast while an upload is still running in this page. */
export function useOwnInvoices(keepFast = false) {
  const query = useOwnInvoicesQuery(undefined, {
    pollingInterval: SLOW_POLL,
    refetchOnFocus: true,
  });
  const moving =
    keepFast || (query.data ?? []).some((i) => isOnItsWay(i.status));
  // RTK Query polls at the shortest interval of all subscriptions: this second
  // one makes it 2 seconds while something moves.
  useOwnInvoicesQuery(undefined, { pollingInterval: FAST_POLL, skip: !moving });
  return { ...query, invoices: query.data ?? null };
}

export function useOwnStatements() {
  const query = useOwnStatementsQuery(undefined, {
    pollingInterval: SLOW_POLL,
    refetchOnFocus: true,
  });
  const moving = (query.data ?? []).some((s) => isOnItsWay(s.status));
  useOwnStatementsQuery(undefined, {
    pollingInterval: FAST_POLL,
    skip: !moving,
  });
  return { ...query, statements: query.data ?? null };
}
