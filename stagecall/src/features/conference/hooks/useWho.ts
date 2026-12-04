// Who is signed in: an organiser (Noor and her volunteers), a speaker or an
// attendee. It only picks pages and menu entries; what a user may read or
// change is decided by Norbix (roles and policies).

import { skipToken } from '@reduxjs/toolkit/query';
import { useAppSelector } from '@/app/hooks';
import { selectUserId } from '@/features/auth/slice';
import { useGetUserQuery } from '@/services/norbix';
import { useGetStagecallConfigQuery } from '@/services/portalApi';

export type Role = 'organiser' | 'speaker' | 'attendee';

export interface Who {
  role: Role;
  userId: string;
  firstName: string;
  fullName: string;
  email: string;
  /** Set when this login cannot read its own record. */
  problem?: string;
}

/** The role a list of role names / ids means; organiser wins over speaker. */
export function roleOf(
  roles: string[],
  ids: { organiserRoleId?: string | null; speakerRoleId?: string | null },
): Role {
  const has = (name: string, id?: string | null) =>
    roles.includes(name) || (!!id && roles.includes(id));
  if (has('Organiser', ids.organiserRoleId)) return 'organiser';
  if (has('Speaker', ids.speakerRoleId)) return 'speaker';
  return 'attendee';
}

/** null while loading. */
export function useWho(): Who | null {
  const userId = useAppSelector(selectUserId) ?? '';
  const user = useGetUserQuery(userId ? { id: userId } : skipToken);
  const config = useGetStagecallConfigQuery();

  // A session that ended (401) is handled for every page by
  // features/auth/session.ts: it signs out and opens the sign-in page.
  const status = (user.error as { status?: number } | undefined)?.status;
  if (user.isError && status !== 401) {
    return {
      role: 'attendee',
      userId,
      firstName: 'there',
      fullName: '',
      email: '',
      problem:
        status === 403
          ? 'Your login cannot open Stagecall yet: it has no role. Please ask the organisers.'
          : 'Your account could not be loaded. Please reload the page.',
    };
  }
  if (!user.data || !config.data) return null;

  const u = user.data.user;
  const info = u?.generalInfo;
  const fullName =
    info?.displayName ||
    [info?.firstName, info?.lastName].filter(Boolean).join(' ') ||
    '';
  return {
    role: roleOf((u?.roles ?? []) as string[], config.data),
    userId,
    firstName: info?.firstName || fullName.split(' ')[0] || 'there',
    fullName,
    email: (u as { email?: string } | undefined)?.email ?? '',
  };
}
