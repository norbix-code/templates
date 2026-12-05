import { describe, expect, it } from 'vitest';
import {
  bundleListValue,
  calculateQuote,
  normaliseLines,
} from '../src/domain/pricing.ts';
import { catalog } from './catalog.fixture.ts';

describe('pricing', () => {
  it('prices single items and adds locker shipping under €75', () => {
    const q = calculateQuote(catalog, [{ sku: 'BOARD', quantity: 1 }]);
    expect(q.subtotal).toBe(3000);
    expect(q.shipping).toBe(299);
    expect(q.total).toBe(3299);
    expect(q.freeShippingRemaining).toBe(4500);
  });

  it('courier costs more', () => {
    expect(
      calculateQuote(catalog, [{ sku: 'BOARD', quantity: 1 }], {
        delivery: 'courier',
      }).shipping,
    ).toBe(499);
  });

  it('a bundle costs its bundle price and holds its parts (plus the €60 gift)', () => {
    const q = calculateQuote(catalog, [{ bundle: 'starter', quantity: 2 }]);
    expect(q.lines[0].lineTotal).toBe(7000);
    expect(q.lines[0].listValue).toBe(
      2 * bundleListValue(catalog, catalog.bundles[0]),
    );
    expect(q.demand).toEqual({ BOARD: 2, 'DIST-1': 2, WIRES: 3 });
  });

  it('bundle parts are never discounted again', () => {
    const q = calculateQuote(catalog, [{ bundle: 'starter', quantity: 1 }], {
      coupon: 'MAKER10',
    });
    expect(q.discount).toBe(0);
  });

  it('multi-buy: three different products from the listed aisles, 10% off those', () => {
    const q = calculateQuote(catalog, [
      { sku: 'DIST-5', quantity: 1 },
      { sku: 'CLIMATE', quantity: 1 },
      { sku: 'WIRES', quantity: 1 },
      { sku: 'BOARD', quantity: 1 },
    ]);
    expect(q.discountLabel).toBe('Parts bin −10%');
    expect(q.discount).toBe(
      Math.round(1700 * 0.1) + Math.round(1600 * 0.1) + Math.round(600 * 0.1),
    );
  });

  it('two variants of one product count as one product for multi-buy', () => {
    const q = calculateQuote(catalog, [
      { sku: 'DIST-1', quantity: 1 },
      { sku: 'DIST-5', quantity: 1 },
      { sku: 'WIRES', quantity: 1 },
    ]);
    expect(q.discount).toBe(0);
  });

  it('a coupon and multi-buy never add up: the better one per line', () => {
    const q = calculateQuote(catalog, [{ sku: 'BOARD', quantity: 1 }], {
      coupon: 'maker10',
    });
    expect(q.discount).toBe(300);
  });

  it('an unknown code is refused', () => {
    expect(() =>
      calculateQuote(catalog, [{ sku: 'BOARD', quantity: 1 }], {
        coupon: 'FREE',
      }),
    ).toThrow(/not valid/);
  });

  it('a recovery code needs the server to vouch for it', () => {
    const lines = [{ sku: 'BOARD', quantity: 1 }];
    expect(() =>
      calculateQuote(catalog, lines, { coupon: 'COMEBACK-ABCDEF123456' }),
    ).toThrow();
    expect(
      calculateQuote(catalog, lines, {
        coupon: 'COMEBACK-ABCDEF123456',
        recoveryCodeValid: true,
      }).discount,
    ).toBe(300);
  });

  it('adds the free gift from €60 and free delivery from €75; the gift can be declined', () => {
    const lines = [
      { sku: 'BOARD', quantity: 2 },
      { sku: 'CLIMATE', quantity: 1 },
    ];
    const q = calculateQuote(catalog, lines);
    expect(q.lines.at(-1)?.type).toBe('gift');
    expect(q.demand.WIRES).toBe(1);
    expect(q.shipping).toBe(0);
    expect(
      calculateQuote(catalog, lines, { giftDeclined: true }).lines.some(
        (l) => l.type === 'gift',
      ),
    ).toBe(false);
  });

  it('refuses more than the shelf has, unless only showing the cart', () => {
    expect(() =>
      calculateQuote(catalog, [{ sku: 'DIST-1', quantity: 3 }]),
    ).toThrow(/Only 2/);
    expect(() =>
      calculateQuote(catalog, [{ sku: 'DIST-1', quantity: 3 }], {
        allowShortStock: true,
      }),
    ).not.toThrow();
  });

  it('counts a bundle part against the same single item', () => {
    expect(() =>
      calculateQuote(catalog, [
        { bundle: 'starter', quantity: 1 },
        { sku: 'DIST-1', quantity: 2 },
      ]),
    ).toThrow(/Only 2/);
  });

  it('merges repeated lines and checks quantities', () => {
    expect(
      normaliseLines([
        { sku: 'BOARD', quantity: 2 },
        { sku: 'BOARD', quantity: 3 },
      ]),
    ).toEqual([{ sku: 'BOARD', quantity: 5 }]);
    expect(() => normaliseLines([{ sku: 'BOARD', quantity: 0 }])).toThrow();
    expect(() => normaliseLines([{ sku: 'BOARD', quantity: 21 }])).toThrow();
    expect(() => normaliseLines('nope')).toThrow();
  });
});
