// Who is signed in: reception (Emma), a vet, or one of the live demo's two
// logins (demo-viewer, demo-manager). It only picks pages, menu entries and
// buttons; what a user may read and change is decided by Norbix (the roles and
// their policies in setup/norbix/roles). A hidden button is a courtesy: the
// same action is refused by Norbix (npm run test:demo-access proves it).

import { skipToken } from '@reduxjs/toolkit/query';
import { useAppSelector } from '@/app/hooks';
import { selectUserId } from '@/features/auth/slice';
import { useGetUserQuery } from '@/services/norbix';
import { useGetClinicConfigQuery } from '@/services/portalApi';

export type Role = 'reception' | 'vet' | 'viewer' | 'manager' | 'none';

/** What the pages offer to each role: the same lines as the role's policy. */
export interface Can {
  /** Write the vet's note and book the next visit. */
  editVisits: boolean;
  /** Add an owner (a Norbix person with the role Pet owner). */
  addOwner: boolean;
  /** Change an owner's answer to offers (their Norbix preferences). */
  changeOffers: boolean;
  /** Send an offer text. */
  sendOffers: boolean;
  /** Add a file to a pet's records. */
  upload: boolean;
}

export const CAN: Record<Role, Can> = {
  reception: {
    editVisits: true,
    addOwner: true,
    changeOffers: true,
    sendOffers: true,
    upload: true,
  },
  vet: {
    editVisits: true,
    addOwner: false,
    changeOffers: false,
    sendOffers: false,
    upload: true,
  },
  manager: {
    editVisits: true,
    addOwner: false,
    changeOffers: false,
    sendOffers: false,
    upload: false,
  },
  viewer: {
    editVisits: false,
    addOwner: false,
    changeOffers: false,
    sendOffers: false,
    upload: false,
  },
  none: {
    editVisits: false,
    addOwner: false,
    changeOffers: false,
    sendOffers: false,
    upload: false,
  },
};

export interface Who {
  role: Role;
  can: Can;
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
      can: CAN.none,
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
  const c = config.data;
  const role: Role = has('Reception', c.receptionRoleId)
    ? 'reception'
    : has('Vet', c.vetRoleId)
      ? 'vet'
      : has('demo-manager', c.demoManagerRoleId)
        ? 'manager'
        : has('demo-viewer', c.demoViewerRoleId)
          ? 'viewer'
          : 'none';
  return {
    role,
    can: CAN[role],
    userId,
    firstName,
    ...(role === 'none'
      ? {
          problem:
            'Pawbook is for the clinic team. Your login has none of the roles Reception, Vet, demo-viewer or demo-manager.',
        }
      : {}),
  };
}
