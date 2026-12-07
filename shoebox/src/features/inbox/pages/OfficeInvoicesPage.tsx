// Mia's Invoices page: every client's invoices, grouped by client and month,
// with what the model read. The ones that wait for her are on top; her answer
// lets the parked workflow run go on.

import { useState } from 'react';
import { Alert, Button, Spinner } from '@/components/ui';
import { useAppDispatch } from '@/app/hooks';
import { norbixApi } from '@/services/norbix';
import { useDemoDecideMutation } from '@/services/portalApi';
import { collectionTag, useDecideInvoiceMutation } from '../api/inboxApi';
import { InvoiceDetail } from '../components/InvoiceDetail';
import { StatusChip } from '../components/StatusChip';
import { useInboxConfig } from '../hooks/useInboxConfig';
import {
  useAllInvoices,
  useCategoryNames,
  useClientsById,
} from '../hooks/useOfficeData';
import {
  forOffice,
  groupByClientAndMonth,
  type MonthGroup,
} from '../rules/grouping';
import {
  formatDate,
  formatMoney,
  formatMonth,
  plural,
  questionForMia,
  reasonForClient,
} from '../text';
import type { Invoice, OfficeClient } from '../types';
import { COLLECTIONS } from '../types';
import { useCan, useWho } from '../hooks/useWho';

/** An SDK error's message, or the app server's `{ error }` answer. */
function problemText(e: unknown): string | undefined {
  const err = e as { message?: string; data?: { error?: string } };
  return err?.message ?? err?.data?.error;
}

export function OfficeInvoicesPage({ firstName }: { firstName: string }) {
  const { workflowId } = useInboxConfig();
  const [decide, decision] = useDecideInvoiceMutation();
  const [demoDecide, demoDecision] = useDemoDecideMutation();
  const dispatch = useAppDispatch();
  const demoManager = useWho()?.demo === 'manager';
  const answering = demoManager ? demoDecision : decision;
  const {
    invoices: all,
    isLoading,
    error,
  } = useAllInvoices(decision.isLoading || demoDecision.isLoading);
  const clients = useClientsById();
  const categories = useCategoryNames();
  const [openId, setOpenId] = useState<string | null>(null);

  const invoices = forOffice(all);
  const waiting = invoices.filter((i) => i.status === 'waiting_for_review');
  const groups = groupByClientAndMonth(invoices);

  const onDecide = async (
    invoiceId: string,
    answer: 'approved' | 'rejected',
  ) => {
    if (demoManager) {
      // The live demo's manager answers through the app's server.
      await demoDecide({ invoiceId, decision: answer });
      dispatch(
        norbixApi.util.invalidateTags([collectionTag(COLLECTIONS.invoices)]),
      );
      return;
    }
    if (workflowId) await decide({ workflowId, invoiceId, decision: answer });
  };
  const clientName = (id?: string | null) =>
    (id && clients[id]?.name) || 'Unknown client';
  const company = (id?: string | null) => (id && clients[id]?.company) || '';
  const opened = invoices.find((i) => i._id === openId) ?? null;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-fg">Invoice inbox</h1>
          <p className="mt-1 text-sm text-fg-muted">
            Hi {firstName}. Everything your clients sent, sorted by client and
            month.
          </p>
        </div>
        <Counters invoices={invoices} />
      </div>

      {(error || answering.error) && (
        <div className="mb-4">
          <Alert kind="error">{problemText(answering.error ?? error)}</Alert>
        </div>
      )}

      {isLoading ? (
        <Spinner label="Loading the inbox…" />
      ) : (
        <>
          {waiting.length > 0 && (
            <section className="mb-8" data-testid="needs-decision">
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-fg-muted">
                Needs your decision
              </h2>
              <ul className="space-y-3">
                {waiting.map((invoice) => (
                  <DecisionCard
                    key={invoice._id}
                    invoice={invoice}
                    client={
                      invoice.client ? clients[invoice.client] : undefined
                    }
                    busy={answering.isLoading}
                    busyHere={
                      answering.isLoading &&
                      answering.originalArgs?.invoiceId === invoice._id
                    }
                    onDecide={onDecide}
                    onOpen={() => setOpenId(invoice._id)}
                  />
                ))}
              </ul>
            </section>
          )}

          {groups.length === 0 ? (
            <p className="rounded-token-lg border border-border-token bg-surface px-5 py-6 text-sm text-fg-muted">
              No invoices yet. They show up here as soon as a client sends one.
            </p>
          ) : (
            groups.map((group) => (
              <section
                key={group.clientId}
                className="mb-8"
                data-testid="client-group"
              >
                <h2 className="text-lg font-semibold text-fg">
                  {clientName(group.clientId)}
                  <span className="ml-2 text-sm font-normal text-fg-muted">
                    {company(group.clientId)}
                  </span>
                </h2>
                {group.months.map((month) => (
                  <MonthTable
                    key={month.month}
                    month={month}
                    categories={categories}
                    onOpen={setOpenId}
                  />
                ))}
              </section>
            ))
          )}
        </>
      )}

      <InvoiceDetail
        invoice={opened}
        onClose={() => setOpenId(null)}
        asAccountant
        authorName={firstName}
        categories={categories}
        clientLabel={
          opened?.client
            ? [clientName(opened.client), company(opened.client)]
                .filter(Boolean)
                .join(' · ')
            : undefined
        }
        onDecide={onDecide}
      />
    </>
  );
}

function Counters({ invoices }: { invoices: Invoice[] }) {
  const count = (status: Invoice['status']) =>
    invoices.filter((i) => i.status === status).length;
  const cells = [
    { label: 'Processed', value: count('processed') },
    { label: 'Your decision', value: count('waiting_for_review') },
    { label: 'Back with client', value: count('adjustments_required') },
    { label: 'On the way', value: count('uploaded') + count('processing') },
  ];
  return (
    <dl className="flex gap-4">
      {cells.map((c) => (
        <div key={c.label} className="text-right">
          <dd className="text-xl font-semibold tabular-nums text-fg">
            {c.value}
          </dd>
          <dt className="text-xs text-fg-muted">{c.label}</dt>
        </div>
      ))}
    </dl>
  );
}

function DecisionCard({
  invoice,
  client,
  busy,
  busyHere,
  onDecide,
  onOpen,
}: {
  invoice: Invoice;
  client?: OfficeClient;
  busy: boolean;
  busyHere: boolean;
  onDecide: (id: string, answer: 'approved' | 'rejected') => Promise<void>;
  onOpen: () => void;
}) {
  const can = useCan();
  return (
    <li className="rounded-token-lg border border-amber-300 bg-amber-50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-fg">
            {client?.name ?? 'Unknown client'}
            <span className="font-normal text-fg-muted">
              {client?.company && ` · ${client.company}`}
            </span>
          </p>
          <p className="mt-1 text-sm text-fg">
            {[
              invoice.supplier,
              invoice.invoice_number && `no. ${invoice.invoice_number}`,
              formatDate(invoice.invoice_date),
              formatMoney(invoice.total),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <p className="mt-1 text-sm font-medium text-amber-900">
            {questionForMia(invoice)}
          </p>
          <button
            type="button"
            onClick={onOpen}
            className="mt-1 text-sm font-medium text-brand hover:underline"
          >
            Details and messages
          </button>
        </div>
        {can.decide && (
          <div className="flex shrink-0 gap-2">
            <Button
              disabled={busy}
              onClick={() => void onDecide(invoice._id, 'approved')}
            >
              {busyHere ? 'Saving…' : 'Approve'}
            </Button>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => void onDecide(invoice._id, 'rejected')}
            >
              Send back
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}

function MonthTable({
  month,
  categories,
  onOpen,
}: {
  month: MonthGroup;
  categories: Record<string, string>;
  onOpen: (id: string) => void;
}) {
  return (
    <div className="mt-3">
      <div className="mb-1 flex items-baseline justify-between">
        <h3 className="text-sm font-semibold text-fg-muted">
          {formatMonth(month.month)}
        </h3>
        <p className="text-sm text-fg-muted">
          {plural(month.items.length, 'invoice')}
          {month.totals.length > 0 &&
            ' · ' + month.totals.map((t) => formatMoney(t)).join(' + ')}
        </p>
      </div>
      <div className="overflow-x-auto rounded-token-lg border border-border-token bg-surface">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-fg-subtle">
            <tr>
              <th className="px-4 py-2 font-medium">Supplier</th>
              <th className="px-4 py-2 font-medium">Date</th>
              <th className="px-4 py-2 text-right font-medium">Amount</th>
              <th className="px-4 py-2 text-right font-medium">Tax</th>
              <th className="px-4 py-2 text-right font-medium">Total</th>
              <th className="px-4 py-2 font-medium">Category</th>
              <th className="px-4 py-2 font-medium">State</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-token">
            {month.items.map((invoice) => (
              <tr
                key={invoice._id}
                data-testid="office-row"
                data-status={invoice.status}
              >
                <td className="px-4 py-2.5">
                  <button
                    type="button"
                    onClick={() => onOpen(invoice._id)}
                    className="text-left font-medium text-fg hover:underline"
                    data-testid="open-detail"
                  >
                    {invoice.supplier || '—'}
                    {(invoice.messages_count ?? 0) > 0 && (
                      <span className="ml-2 text-xs font-normal text-brand">
                        {plural(invoice.messages_count ?? 0, 'message')}
                      </span>
                    )}
                  </button>
                  <span className="block text-xs text-fg-subtle">
                    {invoice.file_name}
                    {invoice.status === 'adjustments_required' &&
                      ` · ${reasonForClient(invoice)}`}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-fg">
                  {formatDate(invoice.invoice_date) || '—'}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-fg">
                  {formatMoney(invoice.amount) || '—'}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-fg">
                  {formatMoney(invoice.tax) || '—'}
                </td>
                <td className="px-4 py-2.5 text-right font-medium tabular-nums text-fg">
                  {formatMoney(invoice.total) || '—'}
                </td>
                <td className="px-4 py-2.5 text-fg">
                  {(invoice.category && categories[invoice.category]) ||
                    invoice.category_name ||
                    '—'}
                </td>
                <td className="px-4 py-2.5">
                  <StatusChip status={invoice.status} forOffice />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
