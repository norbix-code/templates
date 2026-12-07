// One invoice, opened from a row: what was read from it, why it needs another
// look, the conversation between the client and Mia, and (for the client) a
// new file to send in its place. A side panel on a wide screen, the whole
// screen on a phone.

import { useRef } from 'react';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { Alert, Button } from '@/components/ui';
import { useAppSelector } from '@/app/hooks';
import { selectUserId } from '@/features/auth/slice';
import { useReplaceInvoiceMutation } from '../api/inboxApi';
import { useInboxConfig, useOpenFile } from '../hooks/useInboxConfig';
import {
  DOCUMENT_LABEL,
  formatDate,
  formatMoney,
  formatMonth,
  questionForMia,
  reasonForClient,
} from '../text';
import { COLLECTIONS, type Invoice } from '../types';
import { MessageThread } from './MessageThread';
import { SectionTitle, StatusChip } from './StatusChip';
import { useCan } from '../hooks/useWho';

interface Props {
  invoice: Invoice | null;
  onClose: () => void;
  asAccountant: boolean;
  authorName: string;
  /** Category term id → name (Mia); a client sees the stored name. */
  categories?: Record<string, string>;
  /** "Sarah Collins · Bright Bakery" on Mia's side. */
  clientLabel?: string;
  /** Mia's Approve / Send back, on an invoice that waits for her. */
  onDecide?: (id: string, decision: 'approved' | 'rejected') => Promise<void>;
}

export function InvoiceDetail({ invoice, onClose, ...rest }: Props) {
  return (
    <Dialog open={!!invoice} onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/30" aria-hidden="true" />
      <div className="fixed inset-0 flex justify-end">
        <DialogPanel
          className="flex h-full w-full max-w-lg flex-col overflow-y-auto bg-surface shadow-xl"
          data-testid="invoice-detail"
        >
          {invoice && (
            <PanelBody
              key={invoice._id}
              invoice={invoice}
              onClose={onClose}
              {...rest}
            />
          )}
        </DialogPanel>
      </div>
    </Dialog>
  );
}

function PanelBody({
  invoice,
  onClose,
  asAccountant,
  authorName,
  categories = {},
  clientLabel,
  onDecide,
}: Props & { invoice: Invoice }) {
  const can = useCan();
  const openFile = useOpenFile();
  const status = invoice.status;

  return (
    <>
      <header className="flex items-start justify-between gap-3 border-b border-border-token px-5 py-4">
        <div className="min-w-0">
          <DialogTitle className="truncate text-base font-semibold text-fg">
            {invoice.file_name}
          </DialogTitle>
          {clientLabel && (
            <p className="text-sm text-fg-muted">{clientLabel}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <StatusChip status={status} forOffice={asAccountant} />
            {invoice.file?.[0] && (
              <button
                type="button"
                onClick={() => void openFile(invoice.file?.[0])}
                className="text-sm font-medium text-brand hover:underline"
              >
                Open the file
              </button>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-token px-2 py-1 text-sm text-fg-muted hover:bg-app"
        >
          Close
        </button>
      </header>

      <div className="flex-1 space-y-5 px-5 py-4">
        <StateMessage invoice={invoice} asAccountant={asAccountant} />

        {(status === 'processed' ||
          status === 'waiting_for_review' ||
          !!invoice.supplier) && (
          <WhatWasRead
            invoice={invoice}
            asAccountant={asAccountant}
            categories={categories}
          />
        )}

        {asAccountant &&
          can.decide &&
          status === 'waiting_for_review' &&
          onDecide && (
            <div className="flex gap-2">
              <Button
                onClick={() =>
                  void onDecide(invoice._id, 'approved').then(onClose)
                }
              >
                Approve
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  void onDecide(invoice._id, 'rejected').then(onClose)
                }
              >
                Send back
              </Button>
            </div>
          )}

        {/* "replaced" too: right after sending, the row turns "replaced" and
            the confirmation must stay on screen. */}
        {!asAccountant &&
          (status === 'adjustments_required' ||
            status === 'processed' ||
            status === 'replaced') && <SendNewFile invoice={invoice} />}

        <MessageThread
          collection={COLLECTIONS.invoices}
          recordId={invoice._id}
          messages={invoice.messages ?? []}
          asAccountant={asAccountant}
          authorName={authorName}
        />
      </div>
    </>
  );
}

/** Why the file is where it is, in plain words. Mia also sees the technical detail. */
function StateMessage({
  invoice,
  asAccountant,
}: {
  invoice: Invoice;
  asAccountant: boolean;
}) {
  switch (invoice.status) {
    case 'adjustments_required':
      return (
        <>
          <Alert kind="error">
            {reasonForClient(invoice)}
            {asAccountant && invoice.problem_detail && (
              <span className="mt-1 block">{invoice.problem_detail}</span>
            )}
          </Alert>
          {asAccountant && invoice.read_error && (
            <details className="text-xs text-fg-muted">
              <summary className="cursor-pointer">
                Technical error (only you see this)
              </summary>
              <p className="mt-1 whitespace-pre-wrap">{invoice.read_error}</p>
            </details>
          )}
        </>
      );
    case 'waiting_for_review':
      return (
        <Alert kind="info">
          {asAccountant
            ? questionForMia(invoice)
            : 'Mia is taking a look at this one.'}
        </Alert>
      );
    case 'processed':
      return asAccountant ? null : (
        <Alert kind="success">
          Read and in the books. Please check the details below.
        </Alert>
      );
    case 'duplicate':
      return (
        <Alert kind="info">
          You sent this file before. It is not read twice.
        </Alert>
      );
    case 'replaced':
      return <Alert kind="info">A newer file was sent for this one.</Alert>;
    default:
      return <Alert kind="info">Reading the invoice…</Alert>;
  }
}

function WhatWasRead({
  invoice,
  asAccountant,
  categories,
}: {
  invoice: Invoice;
  asAccountant: boolean;
  categories: Record<string, string>;
}) {
  const currency = invoice.total?.currency ?? invoice.amount?.currency ?? 'USD';
  const taxLines = (invoice.tax_lines ?? []).filter(
    (l) => l && typeof l.rate === 'number',
  );
  const category =
    (invoice.category && categories[invoice.category]) ||
    invoice.category_name ||
    '';

  return (
    <section>
      <SectionTitle>What was read</SectionTitle>
      <dl className="grid grid-cols-[minmax(0,40%)_1fr] gap-x-4 gap-y-1.5 text-sm">
        <Row
          label="Document"
          value={DOCUMENT_LABEL[invoice.document_type ?? ''] ?? ''}
        />
        <Row label="From" value={invoice.supplier} />
        <Row label="Supplier VAT / tax id" value={invoice.supplier_tax_id} />
        <Row label="Invoice no." value={invoice.invoice_number} />
        <Row label="Date" value={formatDate(invoice.invoice_date)} />
        <Row
          label="Month in the books"
          value={invoice.month ? formatMonth(invoice.month) : ''}
        />
        <Row label="Made out to" value={invoice.bill_to} />
        <Row label="Net" value={formatMoney(invoice.amount)} />
        {taxLines.length > 1 ? (
          taxLines.map((l) => (
            <Row
              key={l.rate}
              label={`Tax ${l.rate}%`}
              value={[
                typeof l.net === 'number'
                  ? `on ${formatMoney({ value: l.net, currency })}`
                  : '',
                typeof l.tax === 'number'
                  ? formatMoney({ value: l.tax, currency })
                  : '',
              ]
                .filter(Boolean)
                .join(': ')}
            />
          ))
        ) : (
          <Row
            label={taxLines[0] ? `Tax ${taxLines[0].rate}%` : 'Tax'}
            value={formatMoney(invoice.tax)}
          />
        )}
        <Row label="Total" value={formatMoney(invoice.total)} strong />
        <Row label="Category" value={category} />
        <Row label="Language" value={invoice.language} />
        {asAccountant && typeof invoice.confidence === 'number' && (
          <Row
            label="Reading confidence"
            value={`${Math.round(invoice.confidence * 100)}%`}
          />
        )}
      </dl>
      {!asAccountant && (
        <p className="mt-2 text-xs text-fg-subtle">
          Something read wrong? Write to Mia below, or send a better file.
        </p>
      )}
    </section>
  );
}

function Row({
  label,
  value,
  strong,
}: {
  label: string;
  value?: string | null;
  strong?: boolean;
}) {
  return (
    <>
      <dt className="text-fg-subtle">{label}</dt>
      <dd className={strong ? 'font-semibold text-fg' : 'text-fg'}>
        {value || '—'}
      </dd>
    </>
  );
}

/** The client sends a better file for this invoice; the old row becomes "replaced". */
function SendNewFile({ invoice }: { invoice: Invoice }) {
  const userId = useAppSelector(selectUserId) ?? '';
  const { filesIntegrationId } = useInboxConfig();
  const [replace, { isLoading, isSuccess, error, originalArgs }] =
    useReplaceInvoiceMutation();
  const input = useRef<HTMLInputElement>(null);

  const send = (file: File) => {
    if (filesIntegrationId)
      void replace({ old: invoice, file, userId, filesIntegrationId });
  };

  // A row that was already replaced takes no second new file.
  const canSend = invoice.status !== 'replaced';

  return (
    <section className="space-y-3">
      {canSend && (
        <Button
          variant="secondary"
          disabled={isLoading}
          onClick={() => input.current?.click()}
        >
          {isLoading ? 'Sending…' : 'Send a new file for this one'}
        </Button>
      )}
      <input
        ref={input}
        type="file"
        className="hidden"
        data-testid="replace-input"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) send(file);
        }}
      />
      {isSuccess && originalArgs && (
        <Alert kind="success">
          {originalArgs.file.name} is on its way. It is read like any new file.
        </Alert>
      )}
      {error && (
        <Alert kind="error">{(error as { message?: string }).message}</Alert>
      )}
    </section>
  );
}
