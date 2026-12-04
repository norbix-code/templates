// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import { configureStore, createSlice } from '@reduxjs/toolkit';
import {
  sessionEndedMiddleware,
  takeSessionEndedNotice,
  tokenExpiry,
} from './session';

// A rejected RTK Query call, as the middleware sees it.
const rejected = (status: number) => ({
  type: 'norbixApi/executeQuery/rejected',
  payload: { status, message: 'x' },
  meta: {
    rejectedWithValue: true,
    requestStatus: 'rejected',
    requestId: 'r1',
    aborted: false,
    condition: false,
    arg: {},
  },
  error: { message: 'Rejected' },
});

function storeWith(token: string | null) {
  const auth = createSlice({
    name: 'auth',
    initialState: { token },
    reducers: {},
    extraReducers: (b) => b.addCase('auth/reset', () => ({ token: null })),
  });
  return configureStore({
    reducer: { auth: auth.reducer },
    middleware: (g) => g().concat(sessionEndedMiddleware),
  });
}

describe('session end', () => {
  beforeEach(() => sessionStorage.clear());

  it('signs out a signed-in user on 401 and leaves a notice', () => {
    const store = storeWith('tok');
    store.dispatch(rejected(401));
    expect(store.getState().auth.token).toBeNull();
    expect(takeSessionEndedNotice()).toBe(true);
    expect(takeSessionEndedNotice()).toBe(false); // shown once
  });

  it('keeps the session on a refused permission (403) and a network error (0)', () => {
    const store = storeWith('tok');
    store.dispatch(rejected(403));
    store.dispatch(rejected(0));
    expect(store.getState().auth.token).toBe('tok');
    expect(takeSessionEndedNotice()).toBe(false);
  });

  it('does nothing on the sign-in page (a wrong password is 401 with nobody signed in)', () => {
    const store = storeWith(null);
    store.dispatch(rejected(401));
    expect(takeSessionEndedNotice()).toBe(false);
  });

  it('reads the expiry time from a token', () => {
    const body = btoa(JSON.stringify({ exp: 1796200000 })).replace(/=+$/, '');
    expect(tokenExpiry(`h.${body}.s`)).toBe(1796200000);
    expect(tokenExpiry('not-a-token')).toBeNull();
    expect(tokenExpiry(null)).toBeNull();
  });
});
