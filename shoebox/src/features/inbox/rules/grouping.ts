// How Mia's Invoices page groups the files: by client, then by month, with
// one total per currency (invoices in EUR and GBP are never added up).

import type { Invoice, Money } from '../types';

export interface MonthGroup {
  /** "2026-11", or "" for invoices with no date yet. */
  month: string;
  items: Invoice[];
  totals: Money[];
}

export interface ClientGroup {
  /** The client's record id, or "" when the client is not known. */
  clientId: string;
  months: MonthGroup[];
}

/** One total per currency, rounded to cents, in the order the currencies appear. */
export function totalsPerCurrency(items: Invoice[]): Money[] {
  const sums = new Map<string, number>();
  for (const i of items) {
    if (!i.total || typeof i.total.value !== 'number') continue;
    const currency = i.total.currency || 'USD';
    sums.set(
      currency,
      Math.round(((sums.get(currency) ?? 0) + i.total.value) * 100) / 100,
    );
  }
  return [...sums].map(([currency, value]) => ({ currency, value }));
}

/** Clients in order of first appearance; inside a client the newest month first, "no date" last. */
export function groupByClientAndMonth(invoices: Invoice[]): ClientGroup[] {
  const byClient = new Map<string, Map<string, Invoice[]>>();
  for (const invoice of invoices) {
    const clientId = invoice.client ?? '';
    const month = invoice.month ?? '';
    const months = byClient.get(clientId) ?? new Map<string, Invoice[]>();
    months.set(month, [...(months.get(month) ?? []), invoice]);
    byClient.set(clientId, months);
  }

  return [...byClient].map(([clientId, months]) => ({
    clientId,
    months: [...months]
      .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : b.localeCompare(a)))
      .map(([month, items]) => ({
        month,
        items: [...items].sort(
          (a, b) => (a.invoice_date ?? 0) - (b.invoice_date ?? 0),
        ),
        totals: totalsPerCurrency(items),
      })),
  }));
}

/** What Mia's lists show: a file sent twice or replaced by a newer one is left out. */
export function forOffice(invoices: Invoice[]): Invoice[] {
  return invoices.filter(
    (i) => i.status !== 'duplicate' && i.status !== 'replaced',
  );
}

/** What the client's list shows: replaced rows leave; "sent twice" rows go to the bottom. */
export function forClient(invoices: Invoice[]): Invoice[] {
  return invoices
    .filter((i) => i.status !== 'replaced')
    .sort(
      (a, b) =>
        Number(a.status === 'duplicate') - Number(b.status === 'duplicate'),
    );
}
