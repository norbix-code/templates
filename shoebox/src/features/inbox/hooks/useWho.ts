// Who is signed in, for the invoice pages: Mia (the role "Accountant") or a
// client. It only picks pages and menu entries; what a user may read is
// decided by Norbix (roles and policies).

import { skipToken } from '@reduxjs/toolkit/query';
import { useAppSelector } from '@/app/hooks';
import { selectUserId } from '@/features/auth/slice';
import { useGetUserQuery } from '@/services/norbix';
import { useGetInboxConfigQuery } from '@/services/portalApi';

const ACCOUNTANT = 'Accountant';

export interface Who {
  role: 'accountant' | 'client';
  firstName: string;
  /** Set when this login may not read its own record (a role without access). */
  problem?: string;
}

/** null while loading. */
export function useWho(): Who | null {
  const userId = useAppSelector(selectUserId) ?? '';
  const user = useGetUserQuery(userId ? { id: userId } : skipToken);
  const config = useGetInboxConfigQuery();

  // A session that ended (401) is handled for every page by
  // features/auth/session.ts: it signs out and opens the sign-in page.
  const status = (user.error as { status?: number } | undefined)?.status;
  if (user.isError && status === 403) {
    // the login may not read its own record: a role without a client's access
    return {
      role: 'client',
      firstName: 'there',
      problem:
        'Your login cannot open this inbox yet: it is missing the access a client needs. Please ask Mia to check your invitation.',
    };
  }
  if (user.isError && status !== 401) {
    return {
      role: 'client',
      firstName: 'there',
      problem: 'Your account could not be loaded. Please reload the page.',
    };
  }
  if (!user.data || !config.data) return null;

  const info = user.data.user?.generalInfo;
  const firstName =
    info?.firstName || info?.displayName?.split(' ')[0] || 'there';
  // A user's own project roles come as role ids; the id of the role
  // "Accountant" is a server setting (ACCOUNTANT_ROLE_ID).
  const roles = (user.data.user?.roles ?? []) as string[];
  const accountantRoleId = config.data.accountantRoleId;
  const isAccountant =
    roles.includes(ACCOUNTANT) ||
    (!!accountantRoleId && roles.includes(accountantRoleId));

  return { role: isAccountant ? 'accountant' : 'client', firstName };
}
