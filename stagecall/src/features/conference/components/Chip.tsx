// A coloured state badge, and the words for a talk's or a ticket's state.

import type { ReactNode } from 'react';
import type { TalkStatus, TicketStatus } from '../types';

export type Tone = 'wait' | 'good' | 'warn' | 'ask' | 'brand';

const TONES: Record<Tone, string> = {
  wait: 'bg-info-bg text-info-fg',
  good: 'bg-success-bg text-success-fg',
  warn: 'bg-error-bg text-error-fg',
  ask: 'bg-amber-100 text-amber-900',
  brand: 'bg-brand/10 text-brand',
};

export function Chip({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

const TALK: Record<TalkStatus, [Tone, string]> = {
  submitted: ['wait', 'Sent'],
  in_review: ['ask', 'In review'],
  accepted: ['good', 'Accepted'],
  declined: ['warn', 'Declined'],
};

export function TalkChip({ status }: { status: TalkStatus }) {
  const [tone, text] = TALK[status] ?? TALK.submitted;
  return <Chip tone={tone}>{text}</Chip>;
}

const TICKET: Record<TicketStatus, [Tone, string]> = {
  reserved: ['ask', 'Waiting for payment'],
  paid: ['good', 'Paid'],
  cancelled: ['warn', 'Cancelled'],
};

export function TicketChip({ status }: { status: TicketStatus }) {
  const [tone, text] = TICKET[status] ?? TICKET.reserved;
  return <Chip tone={tone}>{text}</Chip>;
}
