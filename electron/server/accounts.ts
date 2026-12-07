// Customer accounts: Norbix Membership does the work (passwords, sessions,
// password reset). The server keeps the Norbix session id in an HttpOnly
// cookie and asks Norbix who it belongs to on each request. There is no user
// table and no session store of our own.

import type { IncomingMessage } from 'node:http';
import { settings } from './config.ts';
import {
  type StaffLevel,
  demoSettings,
  isDemoLogin,
  staffLevel,
  waysIn,
} from './demo.ts';
import { HttpError, email, text } from './http.ts';
import { anonymousClient, serviceClient, sessionClient } from './norbix.ts';

const COOKIE = 'electron_session';
const MAX_AGE = 8 * 60 * 60; // seconds

export interface Customer {
  userId: string;
  sessionId: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  isStaff: boolean;
  /** What they may do on the Warehouse page (server/demo.ts). */
  staff: StaffLevel;
  /** One of the live demo's shared logins: staff pages only. */
  demoLogin: boolean;
  /** The language saved on the account (lt / en), if any. */
  language?: string;
}

export function sessionCookie(
  value: { sessionId: string; userId: string } | null,
): string {
  const content = value
    ? Buffer.from(JSON.stringify(value)).toString('base64url')
    : '';
  const secure = settings.appUrl.startsWith('https://') ? '; Secure' : '';
  return `${COOKIE}=${content}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${value ? MAX_AGE : 0}${secure}`;
}

function readCookie(
  req: IncomingMessage,
): { sessionId: string; userId: string } | null {
  const raw = (req.headers.cookie ?? '')
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
  if (!raw || raw.length > 2000) return null;
  try {
    const value = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (
      typeof value.sessionId === 'string' &&
      /^usr_[A-Za-z0-9]+$/.test(value.userId)
    )
      return value;
  } catch {
    return null;
  }
  return null;
}

const roleIds = (user: Record<string, unknown>): string[] => {
  const roles = (user.roles ?? user.roleIds ?? []) as unknown[];
  return roles.map((r) =>
    typeof r === 'string' ? r : String((r as { id?: string })?.id ?? ''),
  );
};

/** The signed-in customer, or undefined. Norbix checks the session every time. */
export async function currentCustomer(
  req: IncomingMessage,
): Promise<Customer | undefined> {
  const cookie = readCookie(req);
  if (!cookie) return undefined;
  try {
    const { user } = await sessionClient(
      cookie.sessionId,
    ).api.membership.getUser({ id: cookie.userId });
    if (!user || user.id !== cookie.userId) return undefined;
    const info = (user.generalInfo ?? {}) as Record<string, string | undefined>;
    // The roles of a login are read with the server's key (a customer may not list roles).
    const full = (
      await serviceClient().api.membership.getUser({ id: cookie.userId })
    ).user as unknown as Record<string, unknown>;
    const roles = roleIds(full ?? {});
    const demo = demoSettings(process.env);
    const staff = staffLevel(roles, settings.staffRoleId, demo);
    const firstName = info.firstName ?? '';
    const lastName = info.lastName ?? '';
    return {
      userId: user.id,
      sessionId: cookie.sessionId,
      email: String(user.email ?? info.primaryEmail ?? ''),
      firstName,
      lastName,
      displayName:
        info.displayName ||
        [firstName, lastName].filter(Boolean).join(' ') ||
        String(user.email ?? ''),
      language:
        info.language === 'lt' || info.language === 'en'
          ? info.language
          : undefined,
      isStaff: staff !== 'none',
      staff,
      demoLogin: isDemoLogin(roles, demo),
    };
  } catch (error) {
    if ([401, 403, 404].includes((error as { status?: number }).status ?? 0))
      return undefined;
    throw error;
  }
}

export async function requireCustomer(req: IncomingMessage): Promise<Customer> {
  const customer = await currentCustomer(req);
  if (!customer) throw new HttpError(401, 'Please sign in first.');
  // A shared demo login is many visitors at once: it has no account of its own.
  if (customer.demoLogin)
    throw new HttpError(
      403,
      'The demo warehouse login has no customer account.',
    );
  return customer;
}

export async function signIn(body: Record<string, unknown>) {
  const userName = email(body.email);
  const password = text(body.password, 200);
  if (!password) throw new HttpError(400, 'Please enter your password.');
  try {
    const result = await anonymousClient().api.auth.signIn({
      userName,
      password,
    });
    if (!result.sessionId || !result.userId)
      throw new HttpError(401, 'Wrong email or password.');
    return { sessionId: result.sessionId, userId: result.userId };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (
      [400, 401, 403, 404].includes((error as { status?: number }).status ?? 0)
    )
      throw new HttpError(401, 'Wrong email or password.');
    throw error;
  }
}

export async function signOut(req: IncomingMessage) {
  const cookie = readCookie(req);
  if (!cookie) return;
  try {
    await sessionClient(cookie.sessionId).api.auth.signOut();
  } catch {
    // The cookie is cleared anyway.
  }
}

/** One of the live demo's shared logins; the password never leaves the server. */
export async function demoSignIn(who: unknown) {
  const demo = demoSettings(process.env);
  const login =
    who === 'viewer' || who === 'manager' ? demo.logins[who] : undefined;
  if (!demo.on || !login?.email || !login.password)
    throw new HttpError(404, 'This way in is not set up.');
  return signIn(login);
}

export async function register(body: Record<string, unknown>, lang = 'lt') {
  if (!waysIn(demoSettings(process.env)).signUp)
    throw new HttpError(
      403,
      'Creating an account is switched off in this demo.',
    );
  const address = email(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  if (password.length < 12 || password.length > 200)
    throw new HttpError(400, 'Use a password of at least 12 characters.');
  if (body.acceptedTerms !== true)
    throw new HttpError(400, 'Please accept the terms.');
  try {
    await anonymousClient().api.membership.saveEmailUser({
      email: address,
      password,
      userGeneralInfo: {
        firstName: text(body.firstName, 100),
        lastName: text(body.lastName, 100),
        language: lang,
        blockAllMarketingMessages: body.newsletter !== true,
      },
      ignoreUserRegistersAsRole: false,
    });
  } catch (error) {
    const status = (error as { status?: number }).status ?? 0;
    if (status === 409 || /exist/i.test((error as Error).message))
      throw new HttpError(
        409,
        'There is already an account with this email. Sign in instead.',
      );
    if (status === 400) throw new HttpError(400, (error as Error).message);
    throw error;
  }
  return signIn({ email: address, password });
}

/** Norbix emails the reset link (its own template, sandbox email in this demo). */
export async function requestPasswordReset(body: Record<string, unknown>) {
  try {
    await anonymousClient().api.membership.requestPasswordReset({
      email: email(body.email),
    });
  } catch (error) {
    // Never say whether the address has an account.
    if (![400, 404].includes((error as { status?: number }).status ?? 0))
      throw error;
  }
}

/** Guests pay too: Norbix Payments needs a buyer, so a guest gets a login without a password. */
export async function guestBuyer(): Promise<string> {
  const { id } = await serviceClient().api.membership.saveGuestUser({
    ignoreUserRegistersAsRole: false,
    userGeneralInfo: { language: 'en', blockAllMarketingMessages: true },
  });
  if (typeof id !== 'string' || !id.startsWith('usr_'))
    throw new HttpError(
      502,
      'The payment could not be prepared. Please try again.',
    );
  return id;
}

/**
 * Saves the shop language on the customer's login (Membership,
 * userGeneralInfo.language), so it follows them to another device.
 */
export async function saveLanguage(customer: Customer, language: unknown) {
  if (language !== 'lt' && language !== 'en')
    throw new HttpError(400, 'Unknown language.');
  const client = serviceClient();
  const { user } = await client.api.membership.getUser({ id: customer.userId });
  const info = (user?.generalInfo ?? {}) as Record<string, unknown>;
  await client.api.membership.updateUser({
    id: customer.userId,
    userGeneralInfo: {
      ...info,
      language,
      blockAllMarketingMessages: info.blockAllMarketingMessages === true,
    },
    ignoreUserRegistersAsRole: true,
  });
}
