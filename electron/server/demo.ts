// Demo mode (DEMO_MODE=true, the hosted live demo only; docs/demo-mode.md).
// Every rule of the demo is a small function here, so it can be tested
// without a server. A cloned template never switches it on.

import { DEMO_CUSTOMER } from '../src/domain/demo.ts';
import { demoMode } from './config.ts';

type Env = Record<string, string | undefined>;

/** What a login may do on the Warehouse page. */
export type StaffLevel = 'none' | 'view' | 'manage';

export interface DemoSettings {
  on: boolean;
  /** The third way in (own account). Off until own scope is decided. */
  allowSignUp: boolean;
  viewerRoleId: string;
  managerRoleId: string;
  /** The shared logins: on the server only, never sent to the browser. */
  logins: Record<'viewer' | 'manager', { email: string; password: string }>;
}

export function demoSettings(e: Env): DemoSettings {
  const on = demoMode(e);
  return {
    on,
    allowSignUp: on && e.DEMO_ALLOW_SIGN_UP === 'true',
    viewerRoleId: on ? (e.DEMO_VIEWER_ROLE_ID ?? '') : '',
    managerRoleId: on ? (e.DEMO_MANAGER_ROLE_ID ?? '') : '',
    logins: {
      viewer: {
        email: e.DEMO_VIEWER_EMAIL ?? '',
        password: e.DEMO_VIEWER_PASSWORD ?? '',
      },
      manager: {
        email: e.DEMO_MANAGER_EMAIL ?? '',
        password: e.DEMO_MANAGER_PASSWORD ?? '',
      },
    },
  };
}

/** Which ways in the sign-in page may offer (no secrets). */
export const waysIn = (d: DemoSettings) => ({
  viewer: d.on && !!(d.logins.viewer.email && d.logins.viewer.password),
  manager: d.on && !!(d.logins.manager.email && d.logins.manager.password),
  signUp: !d.on || d.allowSignUp,
});

/**
 * The Warehouse level of a login, from its Norbix roles. "Shop staff" and the
 * demo manager may restock and book shipments; the demo viewer only looks.
 * Outside demo mode the demo roles mean nothing.
 */
export function staffLevel(
  roleIds: string[],
  staffRoleId: string,
  d: DemoSettings,
): StaffLevel {
  const has = (id: string) => !!id && roleIds.includes(id);
  if (has(staffRoleId) || has(d.managerRoleId)) return 'manage';
  if (has(d.viewerRoleId)) return 'view';
  return 'none';
}

/** A shared demo login: staff pages only, never a customer account. */
export const isDemoLogin = (roleIds: string[], d: DemoSettings) =>
  d.on &&
  [d.viewerRoleId, d.managerRoleId].some((id) => id && roleIds.includes(id));

/**
 * A checkout request with the visitor's details taken out: the demo keeps no
 * real name, email, phone or home address, whatever the form sent. The parcel
 * locker (a public place) stays.
 */
export function withoutPersonalDetails(
  body: Record<string, unknown>,
): Record<string, unknown> {
  return { ...body, customer: { ...DEMO_CUSTOMER }, remindMe: false };
}
