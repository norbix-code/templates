// Who is signed in, for the invoice pages: Mia (the role "Accountant"), a
// client, or one of the live demo's logins (demo-viewer, demo-manager), who see
// Mia's office. It only picks pages, menu entries and buttons; what a user may
// read or change is decided by Norbix (roles and policies), which refuses the
// rest whatever the page shows.

import { skipToken } from '@reduxjs/toolkit/query';
import { useAppSelector } from '@/app/hooks';
import { selectUserId } from '@/features/auth/slice';
import { useGetUserQuery } from '@/services/norbix';
import { useGetInboxConfigQuery } from '@/services/portalApi';

const ACCOUNTANT = 'Accountant';

/** What the office pages offer this login (a courtesy: Norbix decides). */
export interface Can {
  /** Approve / Send back an invoice that waits for Mia. */
  decide: boolean;
  /** Write messages, confirm or link bank lines, ask for an invoice. */
  write: boolean;
  /** Invite a client (Membership). */
  invite: boolean;
}

const ALL: Can = { decide: true, write: true, invite: true };
const DEMO_CAN: Record<'viewer' | 'manager', Can> = {
  viewer: { decide: false, write: false, invite: false },
  manager: { decide: true, write: true, invite: false },
};

export interface Who {
  role: 'accountant' | 'client';
  /** Set for the live demo's shared logins (they see Mia's office). */
  demo?: 'viewer' | 'manager';
  can: Can;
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
      can: ALL,
      firstName: 'there',
      problem:
        'Your login cannot open this inbox yet: it is missing the access a client needs. Please ask Mia to check your invitation.',
    };
  }
  if (user.isError && status !== 401) {
    return {
      role: 'client',
      can: ALL,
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

  const demo =
    config.data.demoManagerRoleId &&
    roles.includes(config.data.demoManagerRoleId)
      ? 'manager'
      : config.data.demoViewerRoleId &&
          roles.includes(config.data.demoViewerRoleId)
        ? 'viewer'
        : undefined;
  if (demo) return { role: 'accountant', demo, can: DEMO_CAN[demo], firstName };

  return { role: isAccountant ? 'accountant' : 'client', can: ALL, firstName };
}

/** What the office pages offer the signed-in login (all, until it is known). */
export function useCan(): Can {
  return useWho()?.can ?? ALL;
}
