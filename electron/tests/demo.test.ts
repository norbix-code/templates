// Demo mode (the hosted live demo, docs/demo-checkout.md): the checkout
// imitates the payment, and the server never starts with live payment keys.

import { describe, expect, it } from 'vitest';
import { demoMode, paymentsMode, startupProblem } from '../server/config.ts';

describe('demo mode', () => {
  it('is off unless DEMO_MODE is exactly "true"', () => {
    expect(demoMode({})).toBe(false);
    expect(demoMode({ DEMO_MODE: '1' })).toBe(false);
    expect(demoMode({ DEMO_MODE: 'true' })).toBe(true);
  });

  it('never calls a payment provider, even when one is configured', () => {
    expect(paymentsMode({ DEMO_MODE: 'true', PAYMENTS: 'norbix' })).toBe(
      'simulated',
    );
  });

  it('leaves a cloned template as it was', () => {
    expect(paymentsMode({})).toBe('simulated');
    expect(paymentsMode({ PAYMENTS: 'norbix' })).toBe('norbix');
    expect(startupProblem({ PAYMENT_TEST_MODE: 'false' })).toBeUndefined();
  });

  it('refuses to start with live payment keys', () => {
    expect(
      startupProblem({ DEMO_MODE: 'true', PAYMENT_TEST_MODE: 'false' }),
    ).toMatch(/live payment keys/);
    expect(startupProblem({ DEMO_MODE: 'true' })).toBeUndefined();
  });
});
