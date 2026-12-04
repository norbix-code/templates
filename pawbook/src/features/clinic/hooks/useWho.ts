// Who is signed in: reception (Emma) or a vet. It only picks pages and menu
// entries; what a user may read and change is decided by Norbix (the roles
// "Reception" and "Vet" and their policies).

import { skipToken } from '@reduxjs/toolkit/query';
import { useAppSelector } from '@/app/hooks';
import { selectUserId } from '@/features/auth/slice';
import { useGetUserQuery } from '@/services/norbix';
import { useGetClinicConfigQuery } from '@/services/portalApi';

export interface Who {
  role: 'reception' | 'vet' | 'none';
  userId: string;
  firstName: string;
  /** Set when this login cannot be read (a role without access). */
  problem?: string;
}

/** null while loading. */
export function useWho(): Who | null {
  const userId = useAppSelector(selectUserId) ?? '';
  const user = useGetUserQuery(userId ? { id: userId } : skipToken);
  const config = useGetClinicConfigQuery();

  // A session that ended (401) is handled for every page by
  // features/auth/session.ts: it signs out and opens the sign-in page.
  const status = (user.error as { status?: number } | undefined)?.status;
  if (user.isError && status !== 401) {
    return {
      role: 'none',
      userId,
      firstName: 'there',
      problem:
        status === 403
          ? 'Your login has no access to the clinic yet. Please ask Emma to give you the role Reception or Vet.'
          : 'Your account could not be loaded. Please reload the page.',
    };
  }
  if (!user.data || !config.data) return null;

  const info = user.data.user?.generalInfo;
  const firstName =
    info?.firstName || info?.displayName?.split(' ')[0] || 'there';
  // A user's own project roles come as role ids (or names for built-in ones).
  const roles = (user.data.user?.roles ?? []) as string[];
  const has = (name: string, id: string | null) =>
    roles.includes(name) || (!!id && roles.includes(id));
  const role = has('Reception', config.data.receptionRoleId)
    ? 'reception'
    : has('Vet', config.data.vetRoleId)
      ? 'vet'
      : 'none';
  return {
    role,
    userId,
    firstName,
    ...(role === 'none'
      ? {
          problem:
            'Pawbook is for the clinic team. Your login has neither the role Reception nor Vet.',
        }
      : {}),
  };
}
