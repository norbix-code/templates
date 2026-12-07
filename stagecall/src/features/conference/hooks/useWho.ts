// Who is signed in: an organiser (Noor and her volunteers), a speaker, an
// attendee, or one of the live demo's two logins (demo-viewer, demo-manager),
// who see the organiser's pages. It only picks pages, menu entries and
// buttons; what a user may read or change is decided by Norbix (the roles and
// their policies in setup/norbix/roles). A hidden button is a courtesy: the
// same action is refused by Norbix (npm run test:demo-access proves it).

import { skipToken } from '@reduxjs/toolkit/query';
import { useAppSelector } from '@/app/hooks';
import { selectUserId } from '@/features/auth/slice';
import { useGetUserQuery } from '@/services/norbix';
import { useGetStagecallConfigQuery } from '@/services/portalApi';

export type Role = 'organiser' | 'speaker' | 'attendee';

/** The live demo's two shared logins. */
export type DemoLogin = 'viewer' | 'manager';

/** What the organiser's pages offer: the same lines as the role's policy. */
export interface Can {
  /** Accept or decline a proposal (answers the review workflow's wait). */
  review: boolean;
  /** Place a talk in a slot or move it. */
  move: boolean;
  /** Invite a speaker (makes a login: never in the demo). */
  invite: boolean;
  /** Sell a ticket at the desk (the demo's imitated checkout). */
  sell: boolean;
}

const ALL: Can = { review: true, move: true, invite: true, sell: false };
const NOTHING: Can = { review: false, move: false, invite: false, sell: false };

export function canOf(role: Role, demo?: DemoLogin): Can {
  if (demo === 'viewer') return NOTHING;
  if (demo === 'manager')
    return { review: true, move: true, invite: false, sell: true };
  return role === 'organiser' ? ALL : NOTHING;
}

export interface Who {
  role: Role;
  /** Set for the live demo's shared logins. */
  demo?: DemoLogin;
  can: Can;
  userId: string;
  firstName: string;
  fullName: string;
  email: string;
  /** Set when this login cannot read its own record. */
  problem?: string;
}

/** Which demo login a list of role names / ids means, if any. */
export function demoLoginOf(
  roles: string[],
  ids: { demoViewerRoleId?: string | null; demoManagerRoleId?: string | null },
): DemoLogin | undefined {
  const has = (name: string, id?: string | null) =>
    roles.includes(name) || (!!id && roles.includes(id));
  if (has('demo-manager', ids.demoManagerRoleId)) return 'manager';
  if (has('demo-viewer', ids.demoViewerRoleId)) return 'viewer';
  return undefined;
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
      can: NOTHING,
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
  const roles = (u?.roles ?? []) as string[];
  const demo = demoLoginOf(roles, config.data);
  // The demo logins see the organiser's pages, with their own buttons.
  const role = demo ? 'organiser' : roleOf(roles, config.data);
  return {
    role,
    ...(demo ? { demo } : {}),
    can: canOf(role, demo),
    userId,
    firstName: info?.firstName || fullName.split(' ')[0] || 'there',
    fullName,
    email: (u as { email?: string } | undefined)?.email ?? '',
  };
}
