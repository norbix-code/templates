// Small building blocks used on every page.

import type { ReactNode } from 'react';
import { money } from '../domain/format.ts';

export function Price({ cents, was }: { cents: number; was?: number | null }) {
  return (
    <span className="whitespace-nowrap">
      <span className="font-semibold text-fg">{money(cents)}</span>
      {was && was > cents ? (
        <span className="ml-2 text-sm text-fg-subtle line-through">
          {money(was)}
        </span>
      ) : null}
    </span>
  );
}

const TONES = {
  blue: 'bg-blue-50 text-blue-700 ring-blue-200',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-rose-50 text-rose-700 ring-rose-200',
  grey: 'bg-slate-100 text-slate-600 ring-slate-200',
  orange: 'bg-orange-50 text-orange-700 ring-orange-200',
};
export function Badge({
  tone = 'grey',
  children,
}: {
  tone?: keyof typeof TONES;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function StockBadge({ available }: { available?: number }) {
  if (available === undefined) return null;
  if (available <= 0) return <Badge tone="red">Out of stock</Badge>;
  if (available <= 5) return <Badge tone="amber">Only {available} left</Badge>;
  return <Badge tone="green">In stock</Badge>;
}

export const STATUS_TONE: Record<string, keyof typeof TONES> = {
  'awaiting-payment': 'amber',
  paid: 'blue',
  shipped: 'green',
  cancelled: 'grey',
  active: 'green',
  paused: 'amber',
};

export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-token-lg border border-border-token bg-surface shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function Button({
  children,
  kind = 'primary',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  kind?: 'primary' | 'secondary' | 'accent';
}) {
  const look = {
    primary: 'bg-brand text-brand-fg hover:bg-brand-hover',
    accent: 'bg-accent text-white hover:brightness-95',
    secondary:
      'bg-surface text-fg ring-1 ring-inset ring-border-token hover:bg-slate-50',
  }[kind];
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-token px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${look} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-fg">{label}</span>
      {children}
      {hint ? (
        <span className="mt-1 block text-xs text-fg-subtle">{hint}</span>
      ) : null}
    </label>
  );
}

export const inputClass =
  'block w-full rounded-token border border-border-token bg-surface px-3 py-2 text-sm text-fg shadow-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20';

export function Notice({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'error' | 'success';
  children: ReactNode;
}) {
  const look = {
    info: 'bg-info-bg text-info-fg',
    error: 'bg-error-bg text-error-fg',
    success: 'bg-success-bg text-success-fg',
  }[tone];
  return (
    <div className={`rounded-token px-4 py-3 text-sm ${look}`}>{children}</div>
  );
}

export function Spinner() {
  return (
    <div className="py-16 text-center text-sm text-fg-subtle">Loading…</div>
  );
}

export function QuantityInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="inline-flex items-center rounded-token ring-1 ring-inset ring-border-token">
      <button
        type="button"
        aria-label="One less"
        className="px-3 py-1.5 text-fg-muted hover:text-fg"
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <span className="w-8 text-center text-sm font-medium">{value}</span>
      <button
        type="button"
        aria-label="One more"
        className="px-3 py-1.5 text-fg-muted hover:text-fg"
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}
