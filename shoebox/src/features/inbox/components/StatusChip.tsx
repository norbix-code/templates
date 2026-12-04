// Small pieces every invoice page uses: a coloured chip, the state of a file
// in words, and a PDF / JPG badge.

import type { ReactNode } from 'react';
import type { InvoiceStatus } from '../types';

export type Tone = 'wait' | 'good' | 'warn' | 'ask';

const TONES: Record<Tone, string> = {
  wait: 'bg-info-bg text-info-fg',
  good: 'bg-success-bg text-success-fg',
  warn: 'bg-error-bg text-error-fg',
  ask: 'bg-amber-100 text-amber-900',
};

export function Chip({
  tone,
  busy,
  children,
}: {
  tone: Tone;
  busy?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${TONES[tone]}`}
    >
      {busy && (
        <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </span>
  );
}

/** The state of one file, in the words the client (or Mia) reads. */
export function StatusChip({
  status,
  forOffice,
}: {
  status: InvoiceStatus | 'uploading' | 'failed';
  /** Mia's wording for an invoice that waits for her. */
  forOffice?: boolean;
}) {
  switch (status) {
    case 'uploading':
      return (
        <Chip tone="wait" busy>
          Uploading
        </Chip>
      );
    case 'uploaded':
      return (
        <Chip tone="wait" busy>
          Uploaded
        </Chip>
      );
    case 'processing':
      return (
        <Chip tone="wait" busy>
          Processing
        </Chip>
      );
    case 'processed':
      return <Chip tone="good">Processed</Chip>;
    case 'adjustments_required':
      return <Chip tone="warn">Adjustments required</Chip>;
    case 'waiting_for_review':
      return (
        <Chip tone="ask">{forOffice ? 'Needs your decision' : 'With Mia'}</Chip>
      );
    case 'duplicate':
      return <Chip tone="ask">Sent twice</Chip>;
    case 'replaced':
      return <Chip tone="wait">Replaced</Chip>;
    case 'failed':
      return <Chip tone="warn">Not sent</Chip>;
  }
}

export function FileIcon({ name }: { name: string }) {
  // The file's own extension ("PDF", "PNG", "CSV"…), or "FILE" when it has none.
  const dot = name.lastIndexOf('.');
  const extension =
    dot > 0
      ? name
          .slice(dot + 1)
          .toUpperCase()
          .slice(0, 4)
      : 'FILE';
  const pdf = extension === 'PDF';
  return (
    <span
      aria-hidden
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-token text-[10px] font-bold tracking-wide ${
        pdf ? 'bg-rose-50 text-rose-700' : 'bg-sky-50 text-sky-700'
      }`}
    >
      {extension}
    </span>
  );
}

/** A small heading inside a card or panel. */
export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle">
      {children}
    </h3>
  );
}
