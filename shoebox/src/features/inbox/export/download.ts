// Mia's three export buttons: build the rows and hand the file to the browser.

import { buildCsv, buildXlsx, download } from './xlsx';
import {
  TABLE_WIDTHS,
  tableRows,
  xeroRows,
  type ExportInput,
} from './exportRows';

export type ExportFormat = 'xlsx' | 'csv' | 'xero';

/** Saves the file and says how many rows it holds. */
export function exportInvoices(
  input: ExportInput,
  format: ExportFormat,
): number {
  const who = input.clientId
    ? (input.clients[input.clientId]?.company || 'client').replace(
        /[^A-Za-z0-9]+/g,
        '-',
      )
    : 'all-clients';
  const base = `invoices-${who}-${input.month || 'all-months'}`;

  if (format === 'xero') {
    const rows = xeroRows(input);
    download(
      `${base}-xero-bills.csv`,
      buildCsv(rows),
      'text/csv;charset=utf-8',
    );
    return rows.length - 1;
  }

  const rows = tableRows(input);
  if (format === 'csv') {
    download(`${base}.csv`, buildCsv(rows), 'text/csv;charset=utf-8');
  } else {
    download(
      `${base}.xlsx`,
      buildXlsx('Invoices', rows, TABLE_WIDTHS),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
  }
  return rows.length - 1;
}
