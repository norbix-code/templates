// When a signed-in session ends on its own (the token ran out, or Norbix
// refused it), the user goes back to the sign-in page with a short notice,
// instead of seeing errors on a page they can no longer use.
//
// Two ways it is noticed:
//   1. any Norbix call answers 401 while someone is signed in
//      (sessionEndedMiddleware, below), and
//   2. the token's own expiry time passes (useSessionExpiry, in App.tsx).
//
// Both clear the session with `auth/reset` (which empties the whole store, see
// app/store.ts); RequireAuth then sends the user to the sign-in page. The
// notice is kept in sessionStorage because the store is emptied.
//
// Not a session end: a wrong password on the sign-in page (nobody is signed
// in yet), a refused permission (403) and a network error (status 0).

import { useEffect } from 'react';
import { isRejectedWithValue, type Middleware } from '@reduxjs/toolkit';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { reset } from './slice';

const NOTICE_KEY = 'norbix.sessionEnded';

/** Remember, for the sign-in page, that the session ended on its own. */
export function markSessionEnded(): void {
  try {
    sessionStorage.setItem(NOTICE_KEY, '1');
  } catch {
    /* storage blocked: the sign-in page simply shows no notice */
  }
}

/** True once after a session ended on its own; reading it clears it. */
export function takeSessionEndedNotice(): boolean {
  try {
    const ended = sessionStorage.getItem(NOTICE_KEY) === '1';
    sessionStorage.removeItem(NOTICE_KEY);
    return ended;
  } catch {
    return false;
  }
}

/** The HTTP status of a rejected RTK Query call, when it has one. */
function statusOf(payload: unknown): number | undefined {
  if (payload && typeof payload === 'object') {
    const p = payload as { status?: unknown; httpStatus?: unknown };
    if (typeof p.status === 'number') return p.status;
    if (typeof p.httpStatus === 'number') return p.httpStatus;
  }
  return undefined;
}

/** Ends the session when Norbix answers 401 to a signed-in user. */
export const sessionEndedMiddleware: Middleware =
  (api) => (next) => (action) => {
    if (isRejectedWithValue(action) && statusOf(action.payload) === 401) {
      const state = api.getState() as { auth?: { token?: string | null } };
      if (state.auth?.token) {
        markSessionEnded();
        api.dispatch(reset());
      }
    }
    return next(action);
  };

/** Seconds since 1970 when the token stops working, or null if unknown. */
export function tokenExpiry(token: string | null | undefined): number | null {
  if (!token) return null;
  try {
    const part = token.split('.')[1];
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp === 'number' ? exp : null;
  } catch {
    return null;
  }
}

/** Signs the user out at the moment their token runs out (12 hours after sign-in). */
export function useSessionExpiry(): void {
  const token = useAppSelector((s) => s.auth.token);
  const dispatch = useAppDispatch();

  useEffect(() => {
    const exp = tokenExpiry(token);
    if (!exp) return;
    const end = () => {
      markSessionEnded();
      dispatch(reset());
    };
    const msLeft = exp * 1000 - Date.now();
    if (msLeft <= 0) {
      end();
      return;
    }
    // setTimeout cannot wait longer than about 24.8 days; a token never lasts that long.
    const timer = setTimeout(end, Math.min(msLeft, 2_147_000_000));
    return () => clearTimeout(timer);
  }, [token, dispatch]);
}
