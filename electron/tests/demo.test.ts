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

import { securityHeaders } from '../server/http.ts';
import {
  demoSettings,
  isDemoLogin,
  staffLevel,
  waysIn,
  withoutPersonalDetails,
} from '../server/demo.ts';
import { requireStaff } from '../server/staff.ts';
import type { Customer } from '../server/accounts.ts';

const DEMO = demoSettings({
  DEMO_MODE: 'true',
  DEMO_VIEWER_ROLE_ID: 'role_viewer',
  DEMO_MANAGER_ROLE_ID: 'role_manager',
  DEMO_VIEWER_EMAIL: 'v@example.com',
  DEMO_VIEWER_PASSWORD: 'x',
});
const who = (staff: Customer['staff']) => ({ staff }) as Customer;

describe('the demo logins on the Warehouse page', () => {
  it('the viewer looks, the manager and real staff manage', () => {
    expect(staffLevel(['role_viewer'], 'role_staff', DEMO)).toBe('view');
    expect(staffLevel(['role_manager'], 'role_staff', DEMO)).toBe('manage');
    expect(staffLevel(['role_staff'], 'role_staff', DEMO)).toBe('manage');
    expect(staffLevel(['other'], 'role_staff', DEMO)).toBe('none');
  });

  it('the server refuses restock and book-shipment for the viewer', () => {
    expect(requireStaff(who('view'))).toBeTruthy();
    expect(() => requireStaff(who('view'), 'manage')).toThrow(
      /only look around/,
    );
    expect(requireStaff(who('manage'), 'manage')).toBeTruthy();
    expect(() => requireStaff(who('none'))).toThrow(/shop staff/);
    expect(() => requireStaff(undefined)).toThrow(/sign in/);
  });

  it('the demo roles mean nothing outside demo mode', () => {
    const off = demoSettings({
      DEMO_VIEWER_ROLE_ID: 'role_viewer',
      DEMO_MANAGER_ROLE_ID: 'role_manager',
    });
    expect(staffLevel(['role_manager'], 'role_staff', off)).toBe('none');
    expect(isDemoLogin(['role_manager'], off)).toBe(false);
    expect(isDemoLogin(['role_manager'], DEMO)).toBe(true);
    expect(isDemoLogin(['role_staff'], DEMO)).toBe(false);
  });

  it('offers only the ways in that are set up; sign-up is off until allowed', () => {
    expect(waysIn(DEMO)).toEqual({
      viewer: true,
      manager: false,
      signUp: false,
    });
    expect(
      waysIn(demoSettings({ DEMO_MODE: 'true', DEMO_ALLOW_SIGN_UP: 'true' }))
        .signUp,
    ).toBe(true);
    expect(waysIn(demoSettings({}))).toEqual({
      viewer: false,
      manager: false,
      signUp: true,
    });
  });
});

describe('the demo keeps no personal details and stays out of search', () => {
  it('replaces whatever the checkout form sent', () => {
    const sent = {
      lines: [{ sku: 'EL-PIR-1', quantity: 1 }],
      lockerId: 'locker-1',
      remindMe: true,
      customer: {
        firstName: 'Real',
        lastName: 'Person',
        email: 'real.person@gmail.com',
        phone: '+37061234567',
        address: 'Home street 5',
      },
    };
    const kept = withoutPersonalDetails(sent);
    expect(JSON.stringify(kept)).not.toMatch(/Real|gmail|61234567|Home/);
    expect((kept.customer as { email: string }).email).toMatch(
      /@example\.com$/,
    );
    expect(kept.remindMe).toBe(false);
    expect(kept.lockerId).toBe('locker-1');
    expect(kept.lines).toEqual(sent.lines);
  });

  it('sends X-Robots-Tag only in demo mode', () => {
    expect(
      securityHeaders('https://x.example.com', true, true)['X-Robots-Tag'],
    ).toBe('noindex, nofollow');
    expect(
      securityHeaders('https://x.example.com', true)['X-Robots-Tag'],
    ).toBeUndefined();
  });
});
