// Who is signed in, for the board pages: Ray (the role "Owner") or a mechanic.
// It only picks pages and menu entries; what a user may read is decided by
// Norbix (roles and policies).

import { skipToken } from '@reduxjs/toolkit/query';
import { useAppSelector } from '@/app/hooks';
import { selectUserId } from '@/features/auth/slice';
import { useGetUserQuery } from '@/services/norbix';
import { useGetBoardConfigQuery } from '@/services/portalApi';

const OWNER = 'Owner';

export interface Who {
  role: 'owner' | 'mechanic';
  userId: string;
  firstName: string;
  /** Set when this login cannot open the board (a role without access). */
  problem?: string;
}

/** null while loading. */
export function useWho(): Who | null {
  const userId = useAppSelector(selectUserId) ?? '';
  const user = useGetUserQuery(userId ? { id: userId } : skipToken);
  const config = useGetBoardConfigQuery();

  // A session that ended (401) is handled for every page by
  // features/auth/session.ts: it signs out and opens the sign-in page.
  const status = (user.error as { status?: number } | undefined)?.status;
  if (user.isError && status !== 401) {
    return {
      role: 'mechanic',
      userId,
      firstName: 'there',
      problem:
        status === 403
          ? 'Your login cannot open the board yet: ask Ray to give you the role Mechanic.'
          : 'Your account could not be loaded. Please reload the page.',
    };
  }
  if (!user.data || !config.data) return null;

  const info = user.data.user?.generalInfo;
  const firstName =
    info?.firstName || info?.displayName?.split(' ')[0] || 'there';
  // A user's own project roles come as role ids or names; the id of the role
  // "Owner" is a server setting (OWNER_ROLE_ID).
  const roles = (user.data.user?.roles ?? []) as string[];
  const ownerRoleId = config.data.ownerRoleId;
  const isOwner =
    roles.includes(OWNER) || (!!ownerRoleId && roles.includes(ownerRoleId));

  return { role: isOwner ? 'owner' : 'mechanic', userId, firstName };
}
