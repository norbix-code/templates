import { describe, expect, it } from 'vitest';
import {
  notReadyCount,
  tableRows,
  xeroRows,
  type ExportInput,
} from './exportRows';
import type { Invoice } from '../types';

const nov = (day: number) => Date.UTC(2026, 10, day) / 1000;

const base: Invoice = {
  _id: 'x',
  file_name: 'f.pdf',
  status: 'processed',
  client: 'c1',
  month: '2026-11',
};

const input = (invoices: Invoice[]): ExportInput => ({
  invoices,
  clients: {
    c1: { _id: 'c1', name: 'Sarah Collins', company: 'Bright Bakery' },
  },
  categories: {},
  clientId: '',
  month: '',
});

describe('xeroRows', () => {
  it('writes one line per tax rate when every rate has a net amount', () => {
    const rows = xeroRows(
      input([
        {
          ...base,
          supplier: 'Bäckereibedarf Müller GmbH',
          invoice_number: 'RE-2026-11184',
          invoice_date: nov(3),
          amount: { value: 1267.4, currency: 'EUR' },
          tax: { value: 154.86, currency: 'EUR' },
          total: { value: 1422.26, currency: 'EUR' },
          tax_lines: [
            { rate: 7, net: 716.2, tax: 50.13 },
            { rate: 19, net: 551.2, tax: 104.73 },
          ],
          category_name: 'Stock',
        },
      ]),
    );
    expect(rows).toHaveLength(3);
    expect(rows[1].slice(2, 4)).toEqual(['RE-2026-11184', '03/11/2026']);
    expect([rows[1][7], rows[1][10]]).toEqual([716.2, 50.13]);
    expect([rows[2][7], rows[2][10]]).toEqual([551.2, 104.73]);
    expect(rows[1][8]).toBe('310'); // Stock
  });

  it('writes one line when a receipt prints only the tax per rate', () => {
    const rows = xeroRows(
      input([
        {
          ...base,
          supplier: 'Kaffegrossisten AB',
          document_type: 'receipt',
          amount: { value: 1285.8, currency: 'SEK' },
          tax: { value: 199.67, currency: 'SEK' },
          total: { value: 1485.47, currency: 'SEK' },
          tax_lines: [
            { rate: 25, net: null, tax: 87.25 },
            { rate: 12, net: null, tax: 112.42 },
          ],
        },
      ]),
    );
    expect(rows).toHaveLength(2);
    expect([rows[1][7], rows[1][10]]).toEqual([1285.8, 199.67]);
    expect(String(rows[1][5])).not.toContain('%'); // no single rate to name
  });

  it('makes a credit note negative', () => {
    const rows = xeroRows(
      input([
        {
          ...base,
          document_type: 'credit_note',
          amount: { value: -248.5, currency: 'EUR' },
          tax: { value: -52.19, currency: 'EUR' },
          total: { value: -300.69, currency: 'EUR' },
          tax_lines: [{ rate: 21, net: 248.5, tax: 52.19 }],
        },
      ]),
    );
    expect([rows[1][7], rows[1][10]]).toEqual([-248.5, -52.19]);
  });
});

describe('tableRows and notReadyCount', () => {
  it('exports processed rows only and counts the rest', () => {
    const data = input([
      { ...base, _id: 'a', total: { value: 10, currency: 'USD' } },
      { ...base, _id: 'b', status: 'waiting_for_review' },
      { ...base, _id: 'c', status: 'duplicate' },
      { ...base, _id: 'd', status: 'replaced' },
    ]);
    expect(tableRows(data)).toHaveLength(2); // header + one row
    expect(notReadyCount(data)).toBe(1);
  });
});
