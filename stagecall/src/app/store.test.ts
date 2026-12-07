// Sign out, then sign in again in the same tab: the new session must still be
// saved (the live demo's "Look around" → "Sign out" → "Try as manager").
import { describe, expect, it } from 'vitest';
import { persistor, store } from './store';

describe('sign-out', () => {
  it('keeps redux-persist writing after auth/reset', async () => {
    // wait until redux-persist has loaded the (empty) saved state
    await new Promise<void>((resolve) => {
      if (persistor.getState().bootstrapped) return resolve();
      const stop = persistor.subscribe(() => {
        if (persistor.getState().bootstrapped) {
          stop();
          resolve();
        }
      });
    });
    const before = (store.getState() as { _persist?: unknown })._persist;
    expect(before).toBeTruthy();
    store.dispatch({ type: 'auth/reset' });
    expect((store.getState() as { _persist?: unknown })._persist).toEqual(
      before,
    );
  });
});
