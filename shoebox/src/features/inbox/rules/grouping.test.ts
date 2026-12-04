import { describe, expect, it } from 'vitest';
import {
  forClient,
  groupByClientAndMonth,
  totalsPerCurrency,
} from './grouping';
import type { Invoice } from '../types';

const inv = (over: Partial<Invoice>): Invoice => ({
  _id: Math.random().toString(36).slice(2),
  file_name: 'f.pdf',
  status: 'processed',
  ...over,
});

describe('totalsPerCurrency', () => {
  it('never adds up different currencies', () => {
    const totals = totalsPerCurrency([
      inv({ total: { value: 1422.26, currency: 'EUR' } }),
      inv({ total: { value: -300.69, currency: 'EUR' } }),
      inv({ total: { value: 275.98, currency: 'GBP' } }),
      inv({ total: { value: 2824.2, currency: 'USD' } }),
      inv({}), // no total yet
    ]);
    expect(totals).toEqual([
      { currency: 'EUR', value: 1121.57 },
      { currency: 'GBP', value: 275.98 },
      { currency: 'USD', value: 2824.2 },
    ]);
  });
});

describe('groupByClientAndMonth', () => {
  it('puts the newest month first and "no date" last', () => {
    const groups = groupByClientAndMonth([
      inv({ client: 'a', month: '2026-10' }),
      inv({ client: 'a' }),
      inv({ client: 'a', month: '2026-11' }),
      inv({ client: 'b', month: '2026-11' }),
    ]);
    expect(groups.map((g) => g.clientId)).toEqual(['a', 'b']);
    expect(groups[0].months.map((m) => m.month)).toEqual([
      '2026-11',
      '2026-10',
      '',
    ]);
  });
});

describe('forClient', () => {
  it('hides replaced rows and puts duplicates last', () => {
    const list = forClient([
      inv({ _id: 'dup', status: 'duplicate' }),
      inv({ _id: 'old', status: 'replaced' }),
      inv({ _id: 'ok', status: 'processed' }),
    ]);
    expect(list.map((i) => i._id)).toEqual(['ok', 'dup']);
  });
});
