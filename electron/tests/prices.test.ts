import { describe, expect, it } from 'vitest';
// @ts-expect-error a plain .mjs setup script without types
import { decide, supplierRows } from '../setup/prices.mjs';

const rules = {
  minMargin: 0.3,
  undercut: 0.02,
  maxRaise: 0.25,
  importDuty: 0,
  handlingPerUnit: 0.4,
  originalsOnly: true,
  genericBrands: ['Generic'],
};
const board = {
  sku: 'B',
  base: 2990,
  product: { brand: 'Arduino' },
  variant: {},
};
const part = {
  sku: 'P',
  base: 390,
  product: { brand: 'Generic' },
  variant: {},
};

describe('market pricing', () => {
  it('aims 2% below the cheapest same product, ending in .90', () => {
    const d = decide(
      board,
      {
        competitors: [
          { sku: 'B', site: 'a.lt', price_eur: 31.5 },
          { sku: 'B', site: 'b.lt', price_eur: 29.95 },
        ],
        suppliers: [],
      },
      rules,
    );
    expect(d.price).toBe(2890);
    expect(d.note).toMatch(/b\.lt/);
  });

  it('never goes below cost plus the minimum margin', () => {
    const d = decide(
      part,
      {
        competitors: [{ sku: 'P', site: 'a.lt', price_eur: 2.0 }],
        suppliers: [
          {
            sku: 'P',
            price_eur: 2.6,
            shipping_eur: 0,
            pack_qty: 1,
            original: false,
          },
        ],
      },
      rules,
    );
    // cost 2.60 + 0.40 = 3.00 → floor 3.00 / 0.7 = 4.29 → 4.90
    expect(d.cost).toBe(300);
    expect(d.price).toBe(490);
  });

  it('ignores clones for branded boards and approximate or sold-out matches', () => {
    const d = decide(
      board,
      {
        competitors: [
          { sku: 'B', site: 'clone.lt', price_eur: 9.9, clone: true },
          {
            sku: 'B',
            site: 'pack.lt',
            price_eur: 5,
            note: 'approximate: single board',
          },
          {
            sku: 'B',
            site: 'gone.lt',
            price_eur: 6,
            availability: 'Out of stock',
          },
        ],
        suppliers: [{ sku: 'B', price_eur: 6, original: false }],
      },
      rules,
    );
    expect(d.competitor).toBeUndefined();
    expect(d.cost).toBeNull();
    expect(d.price).toBe(2990);
  });

  it('caps the raise when the only offer is a far dearer reseller', () => {
    const zero = {
      sku: 'Z',
      base: 1890,
      product: { brand: 'Raspberry Pi' },
      variant: {},
    };
    const d = decide(
      zero,
      {
        competitors: [{ sku: 'Z', site: 'pigu.lt', price_eur: 86.99 }],
        suppliers: [],
      },
      rules,
    );
    expect(d.price).toBe(2390); // 18.90 × 1.25 = 23.63 → 23.90
    expect(d.note).toMatch(/capped/);
  });

  it('spreads supplier shipping over the pack', () => {
    const d = decide(
      part,
      {
        competitors: [],
        suppliers: [
          {
            sku: 'P',
            price_eur: 9,
            shipping_eur: 1,
            pack_qty: 10,
            original: false,
          },
        ],
      },
      rules,
    );
    expect(d.cost).toBe(140); // (9 + 1) / 10 + 0.40
  });

  it('compares the same pack size only, and costs a 5-pack as five pieces', () => {
    const five = {
      sku: 'F',
      base: 1290,
      product: { brand: 'Generic' },
      variant: { title: '5-pack' },
    };
    const d = decide(
      five,
      {
        competitors: [
          { sku: 'F', site: 'single.lt', price_eur: 2.9, pack_qty: 1 },
          {
            sku: 'F',
            site: 'near.lt',
            price_eur: 8,
            note: 'No 5-pack found; closest is a 4-pack',
          },
          { sku: 'F', site: 'five.lt', price_eur: 13.5, pack_qty: 5 },
        ],
        suppliers: [
          {
            sku: 'F',
            price_eur: 1,
            shipping_eur: 0,
            pack_qty: 1,
            original: false,
          },
        ],
      },
      rules,
    );
    expect(d.competitor.site).toBe('five.lt');
    expect(d.cost).toBe(540); // 1 € × 5 + 0.40
    expect(d.price).toBe(1290); // 13.50 − 2% = 13.23 → 12.90
  });
});

describe('the suppliers table', () => {
  const listing = (o: Record<string, unknown>) => ({
    marketplace: 'aliexpress',
    url: 'https://example.com/x',
    title: 't',
    shipping_eur: null,
    pack_qty: 1,
    original: false,
    checkedAt: '2026-12-05',
    ...o,
  });
  const run = (o: Record<string, unknown>, priceCents: number) =>
    supplierRows(
      { checkedAt: '2026-12-06', suppliers: [listing(o)] },
      () => priceCents,
      {
        ...rules,
        supplierMinMargin: 0.2,
      },
    )[0];

  it('counts a generic part at 20% margin or more, with its own date', () => {
    // 1.61 + 0.40 handling = 2.01 landed; at 2.90 the margin is 30.7%.
    const r = run({ sku: 'EL-HCSR04-1', price_eur: 1.61 }, 290);
    expect(r.landed_cost.value).toBe(2.01);
    expect(r.margin).toBe(30.7);
    expect(r.qualifies).toBe(true);
    expect(r.shipping_known).toBe(false);
    expect(r.checked_at).toBe('2026-12-05');
  });

  it('does not count a margin under 20%', () => {
    const r = run({ sku: 'EL-HCSR04-1', price_eur: 2.2 }, 290);
    expect(r.qualifies).toBe(false);
    expect(r.why_not).toMatch(/margin under 20/);
  });

  it('never counts a clone as the supplier of a branded board', () => {
    const r = run({ sku: 'EL-UNO-R4-WIFI', price_eur: 5 }, 2990);
    expect(r.margin).toBeGreaterThan(20);
    expect(r.qualifies).toBe(false);
    expect(r.why_not).toMatch(/original/);
    expect(
      run({ sku: 'EL-UNO-R4-WIFI', price_eur: 5, original: true }, 2990)
        .qualifies,
    ).toBe(true);
  });

  it('prices a 5-pack variant from single pieces', () => {
    const r = run({ sku: 'EL-PIR-5', price_eur: 2.48 }, 1190);
    expect(r.landed_cost.value).toBe(12.8);
    expect(r.qualifies).toBe(false);
  });
});
