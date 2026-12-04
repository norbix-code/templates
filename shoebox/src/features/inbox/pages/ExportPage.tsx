// Mia's Export page: pick a client and a month, download Excel, CSV or a Xero
// bills import file. Only processed invoices go into the files.

import { useMemo, useState } from 'react';
import { Alert, Button, Spinner } from '@/components/ui';
import { exportInvoices, type ExportFormat } from '../export/download';
import {
  notReadyCount,
  pickForExport,
  type ExportInput,
} from '../export/exportRows';
import {
  useAllInvoices,
  useCategoryNames,
  useClientsById,
} from '../hooks/useOfficeData';
import { totalsPerCurrency } from '../rules/grouping';
import { formatMoney, formatMonth, plural } from '../text';

const selectClass =
  'rounded-token border border-border-token bg-surface px-3 py-2 text-sm text-fg shadow-xs focus:border-brand focus:outline-hidden';

export function ExportPage() {
  const { invoices, isLoading } = useAllInvoices();
  const clients = useClientsById();
  const categories = useCategoryNames();
  const [clientId, setClientId] = useState('');
  const [month, setMonth] = useState('');
  const [saved, setSaved] = useState<string | null>(null);

  const months = useMemo(
    () =>
      [...new Set(invoices.map((i) => i.month).filter((m): m is string => !!m))]
        .sort()
        .reverse(),
    [invoices],
  );
  const clientIds = useMemo(
    () => [
      ...new Set(invoices.map((i) => i.client).filter((c): c is string => !!c)),
    ],
    [invoices],
  );

  const input: ExportInput = { invoices, clients, categories, clientId, month };
  const chosen = pickForExport(input);
  const left = notReadyCount(input);

  const run = (format: ExportFormat) => {
    const rows = exportInvoices(input, format);
    setSaved(`${plural(rows, 'row')} saved.`);
  };

  return (
    <>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold text-fg">Export</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Everything ready for the books, as a file.
        </p>
      </div>

      <div
        className="rounded-token-lg border border-border-token bg-surface p-5"
        data-testid="export"
      >
        <h2 className="text-base font-semibold text-fg">
          Export for the books
        </h2>
        <p className="mt-1 text-sm text-fg-muted">
          Processed invoices, receipts and credit notes. Credit notes have
          negative amounts.
        </p>

        {isLoading ? (
          <div className="mt-4">
            <Spinner label="Loading…" />
          </div>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap gap-3">
              <label className="flex flex-col gap-1 text-sm font-medium text-fg">
                Client
                <select
                  className={selectClass}
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  name="export_client"
                >
                  <option value="">All clients</option>
                  {clientIds.map((id) => (
                    <option key={id} value={id}>
                      {clients[id]?.name ?? id}
                      {clients[id]?.company ? ` · ${clients[id]?.company}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium text-fg">
                Month
                <select
                  className={selectClass}
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  name="export_month"
                >
                  <option value="">All months</option>
                  {months.map((m) => (
                    <option key={m} value={m}>
                      {formatMonth(m)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <p className="mt-4 text-sm text-fg" data-testid="export-summary">
              {plural(chosen.length, 'document')}
              {chosen.length > 0 &&
                ' · ' +
                  totalsPerCurrency(chosen)
                    .map((t) => formatMoney(t))
                    .join(' + ')}
            </p>
            {left > 0 && (
              <p className="mt-1 text-sm text-fg-muted">
                {left} more {left === 1 ? 'is' : 'are'} not ready yet (waiting
                for you or the client) and {left === 1 ? 'is' : 'are'} left out.
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              <Button disabled={!chosen.length} onClick={() => run('xlsx')}>
                Excel (.xlsx)
              </Button>
              <Button
                variant="secondary"
                disabled={!chosen.length}
                onClick={() => run('csv')}
              >
                CSV
              </Button>
              <Button
                variant="secondary"
                disabled={!chosen.length}
                onClick={() => run('xero')}
              >
                Xero bills (.csv)
              </Button>
            </div>
            <p className="mt-3 text-xs text-fg-subtle">
              The Xero file follows Xero&apos;s &quot;Import bills and credit
              notes&quot; template: import it under Purchases → Bills → Import,
              as tax exclusive.
            </p>
            {saved && (
              <div className="mt-3">
                <Alert kind="success">{saved}</Alert>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
