// The board's reads, asked again every 2 seconds while the AI searches (so the
// offers appear on their own) and every 20 seconds otherwise.

import { skipToken } from '@reduxjs/toolkit/query';
import { useGetBoardConfigQuery } from '@/services/portalApi';
import {
  useBoardQuery,
  useMechanicsQuery,
  useMyBoardQuery,
} from '../api/boardApi';

export const FAST_POLL = 2_000;
export const SLOW_POLL = 20_000;

/** Ray's whole board. */
export function useBoard() {
  const query = useBoardQuery(undefined, {
    pollingInterval: SLOW_POLL,
    refetchOnFocus: true,
  });
  const searching = (query.data?.cards ?? []).some(
    (c) => c.status === 'searching',
  );
  // While the plan is being written (no car yet, or a column still without
  // cards) the board fills in card by card: ask often then too.
  const data = query.data;
  const filling =
    !query.isLoading &&
    (!data?.car ||
      data.groups.length === 0 ||
      data.groups.some((g) => !data.cards.some((c) => c.part_group === g._id)));
  // RTK Query polls at the shortest interval of all subscriptions: this second
  // one makes it 2 seconds while a search runs or the board fills.
  useBoardQuery(undefined, {
    pollingInterval: FAST_POLL,
    skip: !searching && !filling,
  });
  return query;
}

/** A mechanic's own cards. */
export function useMyBoard() {
  return useMyBoardQuery(undefined, {
    pollingInterval: SLOW_POLL,
    refetchOnFocus: true,
  });
}

/** The mechanics a card can be given to (Ray only). */
export function useMechanics() {
  const config = useGetBoardConfigQuery();
  const roleId = config.data?.mechanicRoleId;
  const query = useMechanicsQuery(roleId ? { roleId } : skipToken);
  return query.data ?? [];
}

/** The storage of the card photos (FILES_INTEGRATION_ID), or null. */
export function useFilesIntegration(): string | null {
  return useGetBoardConfigQuery().data?.filesIntegrationId ?? null;
}
