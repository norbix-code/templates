// The clinic's people as Pawbook shows them: staff names and owners' answers
// to offers (Norbix marketing preferences). Read by the app's own server route
// (app/api/people), so no login needs the right to list every user.

import { useMemo } from 'react';
import {
  useGetClinicConfigQuery,
  useGetPeopleQuery,
} from '@/services/portalApi';
import type { Person } from '../types';

export function usePeople() {
  const query = useGetPeopleQuery();
  const data = useMemo(() => {
    if (!query.data) return undefined;
    const byId: Record<string, Person> = {};
    for (const p of query.data.people) byId[p.id] = p;
    return byId;
  }, [query.data]);
  return { data, refetch: query.refetch, isError: query.isError };
}

/** The id of the role "Pet owner", for a new owner's invitation. */
export function useOwnerRole(): string {
  return useGetClinicConfigQuery().data?.ownerRoleId ?? '';
}
