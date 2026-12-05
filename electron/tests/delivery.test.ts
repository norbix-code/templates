import { describe, expect, it } from 'vitest';
import {
  findLockers,
  lockerCities,
  parcelLockers,
  resolveDelivery,
} from '../src/domain/delivery.ts';
import type { CheckoutInput } from '../src/domain/types.ts';

const base: CheckoutInput = {
  lines: [],
  delivery: 'locker',
  carrier: 'omniva',
  acceptedTerms: true,
  customer: {
    firstName: 'Emma',
    lastName: 'Jansen',
    email: 'emma@example.com',
    phone: '+31 6 1234 5678',
  },
};

describe('delivery', () => {
  it('has both carriers in the locker directory', () => {
    expect(
      parcelLockers.filter((l) => l.carrier === 'dpd').length,
    ).toBeGreaterThan(300);
    expect(
      parcelLockers.filter((l) => l.carrier === 'omniva').length,
    ).toBeGreaterThan(400);
    expect(lockerCities('dpd')).toContain('Vilnius');
  });

  it('searches lockers without accents', () => {
    const all = findLockers('omniva', 'Vilnius');
    const one = all[0];
    const word = one.address
      .split(' ')[0]
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase();
    expect(findLockers('omniva', 'Vilnius', word).length).toBeGreaterThan(0);
  });

  it('takes the locker from the directory, not from the browser', () => {
    const locker = parcelLockers.find((l) => l.carrier === 'omniva')!;
    const d = resolveDelivery({ ...base, lockerId: locker.id });
    expect(d.lockerName).toBe(locker.name);
    expect(d.address).toBe(locker.address);
  });

  it('refuses a DPD locker for Omniva and an unknown locker', () => {
    const dpd = parcelLockers.find((l) => l.carrier === 'dpd')!;
    expect(() => resolveDelivery({ ...base, lockerId: dpd.id })).toThrow();
    expect(() =>
      resolveDelivery({ ...base, lockerId: 'omniva:nope' }),
    ).toThrow();
  });

  it('courier: listed EU countries, a full address', () => {
    const courier = {
      ...base,
      delivery: 'courier' as const,
      customer: {
        ...base.customer,
        country: 'NL',
        city: 'Utrecht',
        address: 'Oudegracht 1',
        postalCode: '3511 AA',
      },
    };
    expect(resolveDelivery(courier).country).toBe('NL');
    expect(() =>
      resolveDelivery({
        ...courier,
        customer: { ...courier.customer, country: 'US' },
      }),
    ).toThrow();
    expect(() =>
      resolveDelivery({
        ...courier,
        customer: { ...courier.customer, address: '' },
      }),
    ).toThrow();
  });
});
