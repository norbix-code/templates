// Small pieces every Benchwise page uses: coloured chips, skill tags and the
// care note that says the AI only suggests.

import type { ReactNode } from 'react';
import {
  CARE_NOTE,
  DECISION_LABEL,
  FIT_LABEL,
  INTERVIEW_LABEL,
  STATUS_LABEL,
  isOnItsWay,
} from '../text';
import type {
  ApplicationStatus,
  Fit,
  HrDecision,
  InterviewStatus,
} from '../types';

export type Tone = 'brand' | 'accent' | 'good' | 'warn' | 'muted' | 'wait';

const TONES: Record<Tone, string> = {
  brand: 'bg-brand/10 text-brand',
  accent: 'bg-accent/10 text-accent',
  good: 'bg-success-bg text-success-fg',
  warn: 'bg-error-bg text-error-fg',
  muted: 'bg-app text-fg-muted ring-1 ring-inset ring-border-token',
  wait: 'bg-amber-100 text-amber-900',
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

const FIT_TONE: Record<Fit, Tone> = {
  strong: 'good',
  possible: 'accent',
  weak: 'muted',
  none: 'muted',
};

export function FitChip({ fit }: { fit?: Fit }) {
  if (!fit) return null;
  return <Chip tone={FIT_TONE[fit]}>{FIT_LABEL[fit]}</Chip>;
}

const STATUS_TONE: Record<ApplicationStatus, Tone> = {
  received: 'wait',
  reading: 'wait',
  summarised: 'brand',
  interview_proposed: 'accent',
  interview_confirmed: 'good',
  read_failed: 'warn',
};

export function StatusChip({ status }: { status: ApplicationStatus }) {
  return (
    <Chip tone={STATUS_TONE[status]} busy={isOnItsWay(status)}>
      {STATUS_LABEL[status]}
    </Chip>
  );
}

export function DecisionChip({ decision }: { decision?: HrDecision }) {
  if (!decision || decision === 'open') return null;
  return (
    <Chip tone={decision === 'shortlisted' ? 'good' : 'muted'}>
      {DECISION_LABEL[decision]}
    </Chip>
  );
}

const INTERVIEW_TONE: Record<InterviewStatus, Tone> = {
  proposed: 'wait',
  confirmed: 'good',
  declined: 'muted',
  expired: 'muted',
  done: 'muted',
};

export function InterviewChip({ status }: { status: InterviewStatus }) {
  return <Chip tone={INTERVIEW_TONE[status]}>{INTERVIEW_LABEL[status]}</Chip>;
}

export function Skills({ skills }: { skills?: string[] }) {
  if (!skills?.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {skills.map((s) => (
        <span
          key={s}
          className="rounded-token-sm bg-app px-2 py-0.5 text-xs text-fg-muted ring-1 ring-inset ring-border-token"
        >
          {s}
        </span>
      ))}
    </div>
  );
}

/** Shown wherever an AI summary is: the AI suggests, people decide. */
export function CareNote() {
  return (
    <p
      className="flex items-start gap-2 rounded-token border border-accent/30 bg-accent/5 px-3 py-2 text-xs text-fg-muted"
      data-testid="care-note"
    >
      <span aria-hidden className="mt-px font-bold text-accent">
        i
      </span>
      {CARE_NOTE}
    </p>
  );
}

export function Stat({
  label,
  value,
  tone = 'brand',
}: {
  label: string;
  value: number;
  tone?: Tone;
}) {
  return (
    <div className="rounded-token-lg border border-border-token bg-surface px-4 py-3 shadow-xs">
      <div
        className={`text-2xl font-bold ${tone === 'accent' ? 'text-accent' : tone === 'good' ? 'text-success-fg' : 'text-brand'}`}
      >
        {value}
      </div>
      <div className="text-xs text-fg-muted">{label}</div>
    </div>
  );
}
