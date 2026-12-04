// The owners' Norbix people (phone, offers choice), found by the role every
// owner has: "Pet owner" (its id is a server setting, OWNER_ROLE_ID).

import { skipToken } from '@reduxjs/toolkit/query';
import { useGetClinicConfigQuery } from '@/services/portalApi';
import { usePeopleQuery } from '../api/clinicApi';

export function usePeople() {
  const config = useGetClinicConfigQuery();
  const ownerRole = config.data?.ownerRoleId;
  return usePeopleQuery(ownerRole ? { ownerRole } : skipToken);
}

/** The id of the role "Pet owner", for a new owner's invitation. */
export function useOwnerRole(): string {
  return useGetClinicConfigQuery().data?.ownerRoleId ?? '';
}
