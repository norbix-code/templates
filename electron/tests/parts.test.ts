import { describe, expect, it } from 'vitest';
import { buildParts, linesOf, linesTotal } from '../src/domain/parts.ts';
import type { BuildSummary, Catalog } from '../src/domain/types.ts';
import { catalog as base } from './catalog.fixture.ts';

/** The fixture catalogue with some SKUs sold out. */
const soldOut = (...skus: string[]): Catalog => {
  const c = structuredClone(base);
  for (const p of c.products)
    for (const v of p.variants) if (skus.includes(v.sku)) v.available = 0;
  return c;
};

const part = (sku: string, alternatives: string[] = [], quantity = 1) => ({
  sku,
  quantity,
  alternatives,
});

describe('a parts list with alternatives', () => {
  it('takes the part itself while it is in stock', () => {
    const [line] = linesOf(base, [part('DIST-1', ['DIST-5'])]);
    expect(line.pick?.variant.sku).toBe('DIST-1');
    expect(line.alternatives.map((a) => a.variant.sku)).toEqual(['DIST-5']);
  });

  it('takes the first alternative in stock when the part is sold out', () => {
    const c = soldOut('DIST-1');
    const [line] = linesOf(c, [part('DIST-1', ['DIST-5'], 2)]);
    expect(line.main.variant.sku).toBe('DIST-1');
    expect(line.pick?.variant.sku).toBe('DIST-5');
    expect(linesTotal([line])).toBe(line.pick!.variant.price * 2);
  });

  it('has nothing to add when the part and its alternatives are sold out', () => {
    const c = soldOut('DIST-1', 'DIST-5');
    const [line] = linesOf(c, [part('DIST-1', ['DIST-5'])]);
    expect(line.pick).toBeUndefined();
    // The total still shows what the part costs.
    expect(linesTotal([line])).toBe(line.main.variant.price);
  });

  it('skips SKUs the shop does not sell', () => {
    expect(linesOf(base, [part('NOPE'), part('BOARD', ['NOPE'])])).toHaveLength(
      1,
    );
  });

  it('adds the filament of a build as one spool each, once', () => {
    const build = {
      parts: [part('BOARD', [], 2), part('WIRES')],
      filaments: ['WIRES', 'CLIMATE'],
    } as unknown as BuildSummary;
    expect(buildParts(build).map((p) => [p.sku, p.quantity])).toEqual([
      ['BOARD', 2],
      ['WIRES', 1],
      ['CLIMATE', 1],
    ]);
  });
});
