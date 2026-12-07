// Who is signed in, for the board pages: Ray (the role "Owner") or a mechanic.
// It only picks pages and menu entries; what a user may read is decided by
// Norbix (roles and policies).

import { skipToken } from '@reduxjs/toolkit/query';
import { useAppSelector } from '@/app/hooks';
import { selectUserId } from '@/features/auth/slice';
import { useGetUserQuery } from '@/services/norbix';
import { useGetBoardConfigQuery } from '@/services/portalApi';

const OWNER = 'Owner';

/** What the signed-in user may do; the pages show only that. Norbix decides for real. */
export interface Can {
  /** Move cards, give them to someone, start an AI search, choose an offer. */
  edit: boolean;
  /** Add photos. */
  upload: boolean;
}

export interface Who {
  /** owner: Ray. mechanic: their own cards. viewer / manager: the live demo's logins. */
  role: 'owner' | 'mechanic' | 'viewer' | 'manager';
  userId: string;
  firstName: string;
  can: Can;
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
      can: { edit: false, upload: false },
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
  const has = (id: string | null) => !!id && roles.includes(id);
  const isOwner = roles.includes(OWNER) || has(ownerRoleId);

  // The live demo's shared logins see Ray's board, with what their role allows.
  if (has(config.data.demoManagerRoleId))
    return {
      role: 'manager',
      userId,
      firstName,
      can: { edit: true, upload: false },
    };
  if (has(config.data.demoViewerRoleId))
    return {
      role: 'viewer',
      userId,
      firstName,
      can: { edit: false, upload: false },
    };
  return isOwner
    ? { role: 'owner', userId, firstName, can: { edit: true, upload: true } }
    : {
        role: 'mechanic',
        userId,
        firstName,
        can: { edit: true, upload: true },
      };
}
