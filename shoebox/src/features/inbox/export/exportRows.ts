// The rows Mia exports: the invoices of one client (or all) for one month (or
// all), as a table (Excel and CSV) or as a Xero bills import file. Pure
// functions: they only turn records into rows; download.ts writes the file.

import type { Invoice, OfficeClient } from '../types';
import type { Cell } from './xlsx';

export interface ExportInput {
  invoices: Invoice[];
  clients: Record<string, OfficeClient>;
  /** Category term id → name. */
  categories: Record<string, string>;
  /** '' = every client */
  clientId: string;
  /** '' = every month, else "2026-11" */
  month: string;
}

/** Only what is ready for the books: processed invoices, receipts and credit notes. */
export function pickForExport(input: ExportInput): Invoice[] {
  return input.invoices
    .filter((i) => i.status === 'processed')
    .filter((i) => !input.clientId || i.client === input.clientId)
    .filter((i) => !input.month || i.month === input.month)
    .sort(
      (a, b) =>
        (a.client ?? '').localeCompare(b.client ?? '') ||
        (a.invoice_date ?? 0) - (b.invoice_date ?? 0),
    );
}

/** Files in the chosen client and month that are not ready yet (they are left out). */
export function notReadyCount(input: ExportInput): number {
  return input.invoices.filter(
    (i) =>
      !['processed', 'duplicate', 'replaced'].includes(i.status) &&
      (!input.clientId || i.client === input.clientId) &&
      (!input.month || i.month === input.month),
  ).length;
}

function isoDate(seconds?: number | null): string {
  if (!seconds) return '';
  return new Date(seconds * 1000).toISOString().slice(0, 10);
}

/** DD/MM/YYYY, the date format Xero's bill import asks for. */
function xeroDate(seconds?: number | null): string {
  const d = isoDate(seconds);
  return d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '';
}

function categoryOf(i: Invoice, categories: Record<string, string>): string {
  return (i.category && categories[i.category]) || i.category_name || '';
}

const documentLabel = (i: Invoice) =>
  i.document_type === 'credit_note'
    ? 'Credit note'
    : i.document_type === 'receipt'
      ? 'Receipt'
      : 'Invoice';

// ── The table: Excel and CSV ────────────────────────────────────────

export const TABLE_HEADER = [
  'Client',
  'Company',
  'Month',
  'Document',
  'Supplier',
  'Supplier VAT / tax id',
  'Invoice no.',
  'Invoice date',
  'Currency',
  'Net',
  'Tax',
  'Total',
  'Tax rates',
  'Category',
  'File',
];

/** Column widths for the Excel sheet, in characters. */
export const TABLE_WIDTHS = [
  18, 22, 9, 12, 26, 18, 14, 12, 9, 11, 10, 11, 12, 16, 28,
];

export function tableRows(input: ExportInput): Cell[][] {
  const rows: Cell[][] = [TABLE_HEADER];
  for (const i of pickForExport(input)) {
    const client = i.client ? input.clients[i.client] : undefined;
    rows.push([
      client?.name ?? '',
      client?.company ?? '',
      i.month ?? '',
      documentLabel(i),
      i.supplier ?? '',
      i.supplier_tax_id ?? '',
      i.invoice_number ?? '',
      isoDate(i.invoice_date),
      i.total?.currency ?? '',
      i.amount?.value ?? null,
      i.tax?.value ?? null,
      i.total?.value ?? null,
      (i.tax_lines ?? []).map((l) => `${l.rate}%`).join(', '),
      categoryOf(i, input.categories),
      i.file_name,
    ]);
  }
  return rows;
}

// ── Xero bills import ───────────────────────────────────────────────
// Source: Xero Central, "Import bills and credit notes"
// (https://central.xero.com/0/article/Import-bills-and-credit-notes-GL), read
// 2026-12-01. Rows with the same InvoiceNumber become one bill; dates are
// DD/MM/YYYY; a credit note has a negative UnitAmount; TaxAmount is the extra
// column Xero reads when the file is imported as tax exclusive. The column
// names are those of Xero's bill template (* marks the required ones).

export const XERO_HEADER = [
  '*ContactName',
  'EmailAddress',
  '*InvoiceNumber',
  '*InvoiceDate',
  '*DueDate',
  'Description',
  '*Quantity',
  '*UnitAmount',
  '*AccountCode',
  '*TaxType',
  'TaxAmount',
  'Currency',
];

/**
 * Account codes of Xero's default chart of accounts, by expense category.
 * Mia's own organisation may use other codes: change them here.
 */
export const XERO_ACCOUNT: Record<string, string> = {
  Fuel: '449',
  Vehicle: '449',
  Stock: '310',
  Utilities: '445',
  Rent: '469',
  Insurance: '433',
  Marketing: '400',
  'Office supplies': '453',
  Equipment: '473',
  Parking: '449',
};
export const XERO_DEFAULT_ACCOUNT = '429';

/** The purchases tax rate's display name in Mia's Xero; change it to hers. */
export const XERO_TAX_TYPE = 'Tax on Purchases';

const cents = (n: number) => Math.round(n * 100) / 100;

/**
 * One line per tax rate when the document prints a net amount for every rate;
 * otherwise one line with the document's own net and tax (a receipt often
 * prints only the tax per rate).
 */
function xeroLines(
  i: Invoice,
): Array<{ rate: number | null; net: number; tax: number }> {
  const lines = i.tax_lines ?? [];
  if (lines.length > 1 && lines.every((l) => typeof l.net === 'number')) {
    return lines.map((l) => ({
      rate: l.rate,
      net: Math.abs(l.net ?? 0),
      tax: Math.abs(l.tax ?? 0),
    }));
  }
  return [
    {
      rate: lines.length === 1 ? lines[0].rate : null,
      net: Math.abs(i.amount?.value ?? i.total?.value ?? 0),
      tax: Math.abs(i.tax?.value ?? 0),
    },
  ];
}

export function xeroRows(input: ExportInput): Cell[][] {
  const rows: Cell[][] = [XERO_HEADER];
  for (const i of pickForExport(input)) {
    const category = categoryOf(i, input.categories);
    const account = XERO_ACCOUNT[category] ?? XERO_DEFAULT_ACCOUNT;
    const sign = (i.total?.value ?? 0) < 0 ? -1 : 1; // a credit note
    const number = i.invoice_number || i.file_name;
    const date = xeroDate(i.invoice_date);
    for (const line of xeroLines(i)) {
      rows.push([
        i.supplier ?? '',
        '',
        number,
        date,
        date,
        `${documentLabel(i)} ${number}${line.rate !== null ? ` (${line.rate}%)` : ''} · ${category || 'Expense'}`,
        1,
        cents(sign * line.net),
        account,
        XERO_TAX_TYPE,
        cents(sign * line.tax),
        i.total?.currency ?? '',
      ]);
    }
  }
  return rows;
}
