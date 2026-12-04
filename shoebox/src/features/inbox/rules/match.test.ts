import { describe, expect, it } from 'vitest';
import { matchStatement } from './match';
import type { Invoice } from '../types';

const inv = (
  id: string,
  supplier: string,
  value: number,
  currency: string,
  date: string,
): Invoice => ({
  _id: id,
  file_name: `${id}.pdf`,
  status: 'processed',
  supplier,
  total: { value, currency },
  invoice_date: Date.parse(`${date}T00:00:00Z`) / 1000,
});

describe('matchStatement', () => {
  const invoices = [
    inv('a', 'Midwest Restaurant Supply Co.', 2824.2, 'USD', '2026-11-26'),
    inv('b', 'Bäckereibedarf Müller GmbH', 1422.26, 'EUR', '2026-11-03'),
    inv('c', 'JetBrains s.r.o.', 30.37, 'EUR', '2026-11-06'),
    inv('d', 'JetBrains s.r.o.', 30.37, 'EUR', '2026-12-06'),
    inv('e', 'Van Dijk Verpakkingen B.V.', -300.69, 'EUR', '2026-11-12'),
  ];

  it('matches, suggests, leaves out and counts income', () => {
    const r = matchStatement(
      [
        {
          date: '2026-11-28',
          amount: -2824.2,
          counterparty: 'MIDWEST RESTAURANT SUPPLY',
        },
        {
          date: '2026-11-10',
          amount: -1553.18,
          counterparty: 'BACKEREIBEDARF MUELLER GMBH',
        },
        {
          date: '2026-11-07',
          amount: -30.37,
          currency: 'EUR',
          counterparty: 'JETBRAINS',
        },
        {
          date: '2026-12-07',
          amount: -30.37,
          currency: 'EUR',
          counterparty: 'JETBRAINS',
        },
        {
          date: '2026-11-20',
          amount: -212.33,
          counterparty: 'SPRINGFIELD ELECTRIC CO',
        },
        {
          date: '2026-11-25',
          amount: 328.4,
          counterparty: 'VAN DIJK VERPAKKINGEN',
        },
        { date: '2026-11-30', amount: 4250, counterparty: 'SQUARE DEPOSIT' },
      ],
      'USD',
      invoices,
    );
    expect(r.map((m) => [m.state, m.invoice?._id])).toEqual([
      ['matched', 'a'],
      ['possible', 'b'],
      ['matched', 'c'], // the same amount twice: each payment takes the nearest invoice
      ['matched', 'd'],
      ['none', undefined],
      ['possible', 'e'], // a refund in another currency: the credit note, by name
      ['income', undefined],
    ]);
  });

  it("puts Mia's own link first", () => {
    const r = matchStatement(
      [
        {
          date: '2026-11-20',
          amount: -212.33,
          counterparty: 'SPRINGFIELD ELECTRIC CO',
        },
      ],
      'USD',
      invoices,
      [{ line: 0, invoice: 'a' }],
    );
    expect(r[0].state).toBe('linked');
    expect(r[0].invoice?._id).toBe('a');
  });
});
