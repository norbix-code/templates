import { describe, expect, it } from 'vitest';
import { demoCredentials, demoSettings, demoStartProblems } from './demo';
import { dayCounter } from './demoLimits';

describe('demoSettings', () => {
  it('is off unless DEMO_MODE is exactly true', () => {
    expect(demoSettings({}).on).toBe(false);
    expect(demoSettings({ DEMO_MODE: 'yes' }).on).toBe(false);
    expect(demoSettings({ DEMO_MODE: 'true' }).on).toBe(true);
  });

  it('has careful defaults and keeps sign-up off', () => {
    const s = demoSettings({ DEMO_MODE: 'true' });
    expect(s.allowSignUp).toBe(false);
    expect(s.aiStepsPerDay).toBe(10);
    expect(s.aiStepsTotalPerDay).toBe(100);
  });

  it('reads numbers and ignores bad ones', () => {
    expect(demoSettings({ DEMO_AI_STEPS_PER_DAY: '3' }).aiStepsPerDay).toBe(3);
    expect(demoSettings({ DEMO_AI_STEPS_PER_DAY: 'x' }).aiStepsPerDay).toBe(10);
    expect(demoSettings({ DEMO_AI_STEPS_PER_DAY: '-1' }).aiStepsPerDay).toBe(
      10,
    );
  });
});

describe('demoCredentials', () => {
  it('needs both email and password', () => {
    expect(demoCredentials('viewer', { DEMO_VIEWER_EMAIL: 'a@x' })).toBeNull();
    expect(
      demoCredentials('manager', {
        DEMO_MANAGER_EMAIL: 'm@x',
        DEMO_MANAGER_PASSWORD: 'p',
      }),
    ).toEqual({ email: 'm@x', password: 'p' });
  });
});

describe('demoStartProblems', () => {
  it('refuses a live payment key only in demo mode', () => {
    const env = { STRIPE_SECRET_KEY: 'sk_live_abc' };
    expect(demoStartProblems(env)).toEqual([]);
    expect(demoStartProblems({ ...env, DEMO_MODE: 'true' })).toHaveLength(1);
    expect(
      demoStartProblems({ STRIPE_SECRET_KEY: 'sk_test_x', DEMO_MODE: 'true' }),
    ).toEqual([]);
  });
});

describe('dayCounter', () => {
  it('limits one visitor and everybody together, and starts again the next day', () => {
    let now = new Date('2026-12-07T10:00:00Z');
    const c = dayCounter(() => now);
    expect(c.take('a', 2, 3)).toBe(true);
    expect(c.take('a', 2, 3)).toBe(true);
    expect(c.take('a', 2, 3)).toBe(false); // a's own limit
    expect(c.take('b', 2, 3)).toBe(true);
    expect(c.take('c', 2, 3)).toBe(false); // the day's total
    now = new Date('2026-12-08T00:00:01Z');
    expect(c.take('a', 2, 3)).toBe(true);
  });
});
