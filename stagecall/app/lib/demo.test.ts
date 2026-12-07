import { describe, expect, it } from 'vitest';
import {
  demoCredentials,
  demoSettings,
  demoStartProblems,
  paymentsMode,
} from './demo';

describe('demo settings', () => {
  it('are off with careful limits when nothing is set', () => {
    expect(demoSettings({} as NodeJS.ProcessEnv)).toEqual({
      on: false,
      allowSignUp: false,
      aiStepsPerDay: 10,
      maxFilesPerUser: 20,
      maxFileMb: 5,
    });
  });

  it('read the env values', () => {
    const s = demoSettings({
      DEMO_MODE: 'true',
      DEMO_ALLOW_SIGN_UP: 'true',
      DEMO_MAX_FILES_PER_USER: '3',
      DEMO_MAX_FILE_MB: '1',
      DEMO_AI_STEPS_PER_DAY: '0',
    } as unknown as NodeJS.ProcessEnv);
    expect(s).toMatchObject({
      on: true,
      allowSignUp: true,
      maxFilesPerUser: 3,
      maxFileMb: 1,
      aiStepsPerDay: 0,
    });
  });

  it('give a demo login only when both email and password are set', () => {
    const env = {
      DEMO_VIEWER_EMAIL: 'v@example.com',
      DEMO_VIEWER_PASSWORD: 'x',
    } as unknown as NodeJS.ProcessEnv;
    expect(demoCredentials('viewer', env)).toEqual({
      email: 'v@example.com',
      password: 'x',
    });
    expect(demoCredentials('manager', env)).toBeNull();
  });

  it('refuse a live payment key in demo mode only', () => {
    const live = {
      STRIPE_SECRET_KEY: 'sk_live_abc',
    } as unknown as NodeJS.ProcessEnv;
    expect(demoStartProblems(live)).toEqual([]);
    expect(
      demoStartProblems({ ...live, DEMO_MODE: 'true' } as NodeJS.ProcessEnv),
    ).toHaveLength(1);
    expect(
      demoStartProblems({
        DEMO_MODE: 'true',
        STRIPE_SECRET_KEY: 'sk_test_abc',
      } as unknown as NodeJS.ProcessEnv),
    ).toEqual([]);
  });

  it('refuse a live Stripe Payment Link in demo mode', () => {
    const on = { DEMO_MODE: 'true' } as unknown as NodeJS.ProcessEnv;
    expect(
      demoStartProblems({
        ...on,
        TICKET_PAYMENT_LINK: 'https://buy.stripe.com/abc',
      }),
    ).toHaveLength(1);
    expect(
      demoStartProblems({
        ...on,
        TICKET_PAYMENT_LINK: 'https://buy.stripe.com/test_abc',
      }),
    ).toEqual([]);
  });

  it('imitate every purchase in demo mode, whatever is set', () => {
    const link = 'https://buy.stripe.com/test_abc';
    expect(
      paymentsMode({
        DEMO_MODE: 'true',
        TICKET_PAYMENT_LINK: link,
      } as unknown as NodeJS.ProcessEnv),
    ).toBe('imitated');
    expect(
      paymentsMode({
        TICKET_PAYMENT_LINK: link,
      } as unknown as NodeJS.ProcessEnv),
    ).toBe('stripe');
    expect(paymentsMode({} as NodeJS.ProcessEnv)).toBe('reserve-only');
  });
});
