// Every sentence and number format a person reads on the invoice pages.
// Kept in one place so the wording stays the same everywhere.

import type { Invoice, Money, Statement } from './types';

/** What the client reads next to a file that needs another look. */
export function reasonForClient(invoice: Invoice): string {
  switch (invoice.problem) {
    case 'unreadable_total':
      return 'I could not read the total. Please take the picture again.';
    case 'missing_date':
      return 'There is no date on this invoice. Please send a copy that shows it.';
    case 'missing_supplier':
      return 'I could not see who this invoice is from. Please take the picture again.';
    case 'not_an_invoice':
      return 'This does not look like an invoice. Please check the file.';
    case 'other_company':
      return 'This invoice is made out to another company. Please check it.';
    case 'sums_do_not_add_up':
      return 'The numbers on this invoice do not add up. Please send a clearer copy.';
    case 'unknown_currency':
      return 'This invoice is in a currency Mia does not use yet. She will look at it.';
    case 'read_failed':
      return 'I could not open this file. Please send it once more.';
    default:
      return 'Something on it could not be read. Please send it once more.';
  }
}

/** What Mia reads next to a file that waits for her decision. */
export function questionForMia(invoice: Invoice): string {
  if (invoice.problem_detail) return invoice.problem_detail;
  switch (invoice.problem) {
    case 'other_company':
      return 'Made out to another company.';
    case 'sums_do_not_add_up':
      return 'Net plus tax is not the total.';
    case 'unknown_currency':
      return 'A currency the books do not use yet.';
    default:
      return 'Needs your decision.';
  }
}

/** What the client reads when a bank statement could not be read. */
export function statementProblem(statement: Statement): string {
  switch (statement.problem) {
    case 'not_a_statement':
      return 'This does not look like a bank statement. Please check the file.';
    case 'no_lines':
      return 'No transactions could be read. Please send a clearer copy or the CSV export.';
    default:
      return 'This file could not be read. Please send it once more, or the CSV export from your bank.';
  }
}

export const DOCUMENT_LABEL: Record<string, string> = {
  invoice: 'Invoice',
  credit_note: 'Credit note',
  receipt: 'Receipt',
  other: 'Not an invoice',
};

/** "$1,234.50", "€1.234,50" style per currency; empty for no amount. */
export function formatMoney(m?: Money | null): string {
  if (!m || typeof m.value !== 'number') return '';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: m.currency || 'USD',
    }).format(m.value);
  } catch {
    return `${m.value.toFixed(2)} ${m.currency ?? ''}`.trim();
  }
}

/** Seconds since 1970 → "Nov 3, 2026"; empty for no date. */
export function formatDate(seconds?: number | null): string {
  if (!seconds) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(seconds * 1000));
}

/** "2026-11" → "November 2026". */
export function formatMonth(month?: string | null): string {
  if (!month || !/^\d{4}-\d{2}$/.test(month)) return 'No date yet';
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

/** Seconds since 1970 → "Dec 1, 8:23 PM" (the reader's own time zone). */
export function formatMessageTime(seconds: number): string {
  return new Date(seconds * 1000).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** "1 message", "3 messages". */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
