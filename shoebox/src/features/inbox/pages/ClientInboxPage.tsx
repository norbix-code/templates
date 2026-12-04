// The client's page ("Hi Marcus"): drop a pile of files or take one photo.
// Every file gets its own row at once, and its state moves by itself:
// uploading → uploaded → processing → processed, or adjustments required with
// the reason in plain words.

import { useState, type DragEvent } from 'react';
import { Alert, Spinner } from '@/components/ui';
import { useAppSelector } from '@/app/hooks';
import { selectUserId } from '@/features/auth/slice';
import { useDeleteOneMutation } from '@/services/norbix';
import { useSendInvoiceMutation } from '../api/inboxApi';
import { invoiceFileProblem } from '../api/files';
import { InvoiceDetail } from '../components/InvoiceDetail';
import { FileIcon, StatusChip } from '../components/StatusChip';
import { useInboxConfig } from '../hooks/useInboxConfig';
import { useOwnInvoices } from '../hooks/useOwnData';
import { forClient } from '../rules/grouping';
import { formatDate, formatMoney, plural, reasonForClient } from '../text';
import { COLLECTIONS, isOnItsWay, type Invoice } from '../types';
import { FilePicker } from '../components/FilePicker';

/** A file on its way to the storage: it has no record yet. */
interface Sending {
  key: string;
  name: string;
  state: 'uploading' | 'failed';
  error?: string;
}

export function ClientInboxPage({ firstName }: { firstName: string }) {
  const userId = useAppSelector(selectUserId) ?? '';
  const { filesIntegrationId } = useInboxConfig();
  const [sendInvoice] = useSendInvoiceMutation();
  const [sending, setSending] = useState<Sending[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);

  const uploading = sending.some((s) => s.state === 'uploading');
  const { invoices, error } = useOwnInvoices(uploading);
  const list = forClient(invoices ?? []);

  /** Each file is sent on its own; a row shows it at once. */
  const send = (files: File[]) => {
    if (!userId || files.length === 0) return;
    const batch = files.map((file, i) => ({
      file,
      key: `${Date.now()}-${i}-${file.name}`,
    }));
    setSending((s) => [
      ...batch.map(({ file, key }) => ({
        key,
        name: file.name,
        state: 'uploading' as const,
      })),
      ...s,
    ]);
    for (const { file, key } of batch) {
      const problem =
        invoiceFileProblem(file) ??
        (filesIntegrationId ? null : 'No file storage is connected yet.');
      const job = problem
        ? Promise.reject(new Error(problem))
        : sendInvoice({
            file,
            userId,
            filesIntegrationId: filesIntegrationId!,
          }).unwrap();
      job
        .then(() => setSending((s) => s.filter((x) => x.key !== key)))
        .catch((e: { message?: string }) =>
          setSending((s) =>
            s.map((x) =>
              x.key === key
                ? {
                    ...x,
                    state: 'failed',
                    error: e.message ?? 'The file was not sent.',
                  }
                : x,
            ),
          ),
        );
    }
  };

  return (
    <>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold text-fg">Hi {firstName}</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Send your invoices here. One photo or the whole pile, in any order.
        </p>
      </div>

      <DropZone onFiles={send} />

      {error && (
        <div className="mt-4">
          <Alert kind="error">{(error as { message?: string }).message}</Alert>
        </div>
      )}

      <div className="mt-6">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-fg-muted">
            Your files
          </h2>
          {(list.length > 0 || sending.length > 0) && (
            <p className="text-sm text-fg-muted" data-testid="summary">
              {summary(list, sending.length)}
            </p>
          )}
        </div>

        {invoices === null && !error ? (
          <Spinner label="Loading your files…" />
        ) : list.length === 0 && sending.length === 0 ? (
          <p className="rounded-token-lg border border-border-token bg-surface px-5 py-6 text-sm text-fg-muted">
            Nothing here yet. Your files show up here as soon as you send them.
          </p>
        ) : (
          <ul className="divide-y divide-border-token overflow-hidden rounded-token-lg border border-border-token bg-surface">
            {sending.map((s) => (
              <li key={s.key} className="flex items-start gap-3 px-4 py-3">
                <FileIcon name={s.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-fg">
                    {s.name}
                  </p>
                  {s.state === 'failed' && (
                    <p className="mt-0.5 text-sm text-error-fg">{s.error}</p>
                  )}
                </div>
                <StatusChip status={s.state} />
              </li>
            ))}
            {list.map((invoice) => (
              <InvoiceRow
                key={invoice._id}
                invoice={invoice}
                onOpen={() => setOpenId(invoice._id)}
              />
            ))}
          </ul>
        )}
      </div>

      <InvoiceDetail
        // looked up in the full list: a row that was just replaced keeps its panel open
        invoice={(invoices ?? []).find((i) => i._id === openId) ?? null}
        onClose={() => setOpenId(null)}
        asAccountant={false}
        authorName={firstName}
      />
    </>
  );
}

/** "2 on the way · 3 processed · 1 to send again · 1 with Mia · 1 sent twice" */
function summary(list: Invoice[], sending: number): string {
  const count = (status: Invoice['status']) =>
    list.filter((i) => i.status === status).length;
  const moving = list.filter((i) => isOnItsWay(i.status)).length + sending;
  return [
    moving > 0 && `${moving} on the way`,
    count('processed') > 0 && `${count('processed')} processed`,
    count('adjustments_required') > 0 &&
      `${count('adjustments_required')} to send again`,
    count('waiting_for_review') > 0 &&
      `${count('waiting_for_review')} with Mia`,
    count('duplicate') > 0 && `${count('duplicate')} sent twice`,
  ]
    .filter(Boolean)
    .join(' · ');
}

function DropZone({ onFiles }: { onFiles: (files: File[]) => void }) {
  const [over, setOver] = useState(false);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    onFiles(Array.from(e.dataTransfer.files));
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      data-testid="drop-zone"
      className={`rounded-token-lg border-2 border-dashed px-5 py-8 text-center transition ${
        over ? 'border-brand bg-brand/5' : 'border-border-token bg-surface'
      }`}
    >
      <p className="text-base font-medium text-fg">Drop your invoices here</p>
      <p className="mt-1 text-sm text-fg-muted">
        PDF, JPG or PNG, up to 10 MB each
      </p>
      <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
        {/* No file-type filter: macOS greys out "Open" for a PDF it does not
            recognise by type. Every file is checked in invoiceFileProblem(). */}
        <FilePicker
          multiple
          label="Choose files"
          testId="file-input"
          onFiles={onFiles}
        />
        <FilePicker
          label="Take a photo"
          variant="secondary"
          accept="image/*"
          capture="environment"
          onFiles={onFiles}
        />
      </div>
    </div>
  );
}

function InvoiceRow({
  invoice,
  onOpen,
}: {
  invoice: Invoice;
  onOpen: () => void;
}) {
  const [deleteRow] = useDeleteOneMutation();
  const messages = invoice.messages_count ?? 0;
  const read = [
    invoice.document_type === 'credit_note' && 'Credit note',
    invoice.supplier,
    formatDate(invoice.invoice_date),
    formatMoney(invoice.total),
  ].filter(Boolean);

  return (
    <li
      className="flex items-start gap-3 px-4 py-3"
      data-testid="invoice-row"
      data-status={invoice.status}
    >
      <FileIcon name={invoice.file_name} />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpen}
          className="block max-w-full truncate text-left text-sm font-medium text-fg hover:underline"
          data-testid="open-detail"
        >
          {invoice.file_name}
          {messages > 0 && (
            <span className="ml-2 text-xs font-normal text-brand">
              {plural(messages, 'message')}
            </span>
          )}
        </button>
        <RowText
          invoice={invoice}
          read={read.join(' · ')}
          onRemove={() =>
            void deleteRow({
              collectionName: COLLECTIONS.invoices,
              id: invoice._id,
            })
          }
        />
      </div>
      <StatusChip status={invoice.status} />
    </li>
  );
}

function RowText({
  invoice,
  read,
  onRemove,
}: {
  invoice: Invoice;
  read: string;
  onRemove: () => void;
}) {
  switch (invoice.status) {
    case 'duplicate':
      return (
        <p className="mt-0.5 text-sm text-fg-muted">
          You sent this file before. It is not read twice.{' '}
          <button
            type="button"
            className="font-medium text-brand hover:underline"
            onClick={onRemove}
          >
            Remove from the list
          </button>
        </p>
      );
    case 'adjustments_required':
      return (
        <p className="mt-0.5 text-sm text-error-fg">
          {reasonForClient(invoice)}
        </p>
      );
    case 'waiting_for_review':
      return (
        <p className="mt-0.5 text-sm text-fg-muted">
          {read}
          {read && ' · '}Mia is taking a look at this one.
        </p>
      );
    case 'processed':
      return <p className="mt-0.5 text-sm text-fg-muted">{read}</p>;
    default:
      return (
        <p className="mt-0.5 text-sm text-fg-subtle">
          {invoice.status === 'processing'
            ? 'Reading the invoice…'
            : 'Received. Waiting to be read…'}
        </p>
      );
  }
}
