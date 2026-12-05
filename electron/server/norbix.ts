// The Norbix SDK clients the server uses. The browser never talks to Norbix
// directly: every call goes through this server, which holds the API key.

import { Norbix, NORBIX_API_URL, NORBIX_HUB_URL } from '@norbix.ai/ts';
import { settings } from './config.ts';
import { HttpError } from './http.ts';

function base(language = 'en') {
  return {
    projectId: settings.projectId,
    env: settings.norbixEnv,
    baseUrl: {
      api: process.env.API_BASE_URL || NORBIX_API_URL,
      hub: process.env.HUB_BASE_URL || NORBIX_HUB_URL,
    },
    language,
  };
}

/** The shop server itself (service user "Electron web shop", role Shop server). */
export function serviceClient(language = 'en'): Norbix {
  if (!settings.apiKey || !settings.projectId)
    throw new HttpError(
      503,
      'The shop is not connected to Norbix yet (PROJECT_ID / API_KEY).',
    );
  return new Norbix(
    { ...base(language), apiKey: settings.apiKey },
    { envSource: {} },
  );
}

/** Anonymous calls: sign in, sign up, password reset. */
export function anonymousClient(): Norbix {
  return new Norbix({ ...base(), auth: { type: 'none' } }, { envSource: {} });
}

/** A signed-in customer: their Norbix session from our HttpOnly cookie. */
export function sessionClient(sessionId: string): Norbix {
  return new Norbix(
    { ...base(), auth: { type: 'session', sessionId } },
    { envSource: {} },
  );
}

/** A record's id, whatever shape the API gave it in. */
export function recordId(row: Record<string, unknown>): string {
  const id = row._id ?? row.id;
  if (typeof id === 'string') return id;
  if (id && typeof id === 'object')
    return String((id as { $oid?: string }).$oid ?? '');
  return '';
}

/** A reference field (another record, a user) as a plain id. */
export function refId(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const v = value as Record<string, unknown>;
    return String(v.id ?? v._id ?? v.$oid ?? '');
  }
  return '';
}

/** Norbix money fields are { value: 24.9, currency: 'EUR' }; the shop counts cents. */
export const toMoney = (cents: number) => ({
  value: cents / 100,
  currency: 'EUR',
});
export const fromMoney = (value: unknown) =>
  Math.round(
    Number((value as { value?: number } | undefined)?.value ?? 0) * 100,
  );
