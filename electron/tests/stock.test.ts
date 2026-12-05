import { describe, expect, it } from 'vitest';
import { demandToLines } from '../server/stock.ts';

describe('stock', () => {
  it('turns cart demand into sorted stock lines without zeros', () => {
    expect(demandToLines({ 'B-2': 1, 'A-1': 3, 'C-0': 0 })).toEqual([
      { sku: 'A-1', quantity: 3 },
      { sku: 'B-2', quantity: 1 },
    ]);
  });
});
