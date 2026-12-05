import { t } from '../i18n.ts';
// Small building blocks used on every page.

import type { ReactNode } from 'react';
import { money } from '../domain/format.ts';
import { Icon } from './Icon.tsx';

export function Price({
  cents,
  was,
  size = 'md',
}: {
  cents: number;
  was?: number | null;
  size?: 'md' | 'lg';
}) {
  return (
    <span className="whitespace-nowrap">
      <span
        className={`font-semibold text-ink ${size === 'lg' ? 'font-display text-3xl' : 'text-base'}`}
      >
        {money(cents)}
      </span>
      {was && was > cents ? (
        <span className="ml-2 text-sm text-fg-subtle line-through">
          {money(was)}
        </span>
      ) : null}
    </span>
  );
}

const TONES = {
  ink: 'bg-ink text-white',
  accent: 'bg-accent text-white',
  blue: 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200',
  green: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200',
  red: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
  grey: 'bg-white text-fg-muted ring-1 ring-inset ring-border-token',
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
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

/** The stock line under a price: a coloured dot, the stock, and when it ships. */
export function StockLine({ available }: { available?: number }) {
  if (available === undefined) return null;
  const [dot, text, when] =
    available <= 0
      ? ['bg-rose-500', t('Out of stock'), t('back soon')]
      : available <= 5
        ? [
            'bg-amber-500',
            t('Only {n} left', { n: available }),
            t('ships in 1 working day'),
          ]
        : ['bg-emerald-500', t('In stock'), t('ships in 1 working day')];
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      <span className="font-medium text-ink">{text}</span>
      <span className="hidden text-fg-subtle sm:inline">· {when}</span>
    </span>
  );
}

export const STATUS_TONE: Record<string, keyof typeof TONES> = {
  'awaiting-payment': 'amber',
  paid: 'blue',
  shipped: 'green',
  cancelled: 'grey',
  expired: 'grey',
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
      className={`rounded-token-lg border border-border-token bg-surface ${className}`}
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
  kind?: 'primary' | 'secondary' | 'accent' | 'ink';
}) {
  const look = {
    primary: 'bg-brand text-brand-fg hover:bg-brand-hover',
    accent: 'bg-accent text-white hover:bg-accent-hover',
    ink: 'bg-ink text-white hover:bg-black',
    secondary:
      'bg-white text-ink ring-1 ring-inset ring-border-token hover:ring-ink',
  }[kind];
  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-token px-5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${look} ${className}`}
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
      <span className="mb-1.5 block font-medium text-ink">{label}</span>
      {children}
      {hint ? (
        <span className="mt-1 block text-xs text-fg-subtle">{hint}</span>
      ) : null}
    </label>
  );
}

export const inputClass =
  'block h-12 w-full rounded-token border border-border-token bg-white px-4 text-[15px] text-ink placeholder:text-fg-subtle focus:border-ink focus:outline-none focus:ring-0';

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
    <div className="py-24 text-center text-sm text-fg-subtle">
      {t('Loading…')}
    </div>
  );
}

export function QuantityInput({
  value,
  onChange,
  small = false,
}: {
  value: number;
  onChange: (n: number) => void;
  small?: boolean;
}) {
  const h = small ? 'h-9' : 'h-12';
  return (
    <div
      className={`inline-flex ${h} items-center rounded-token border border-border-token bg-white`}
    >
      <button
        type="button"
        aria-label={t('One less')}
        className="grid h-full w-10 place-items-center text-fg-muted hover:text-ink"
        onClick={() => onChange(value - 1)}
      >
        <Icon name="minus" className="h-4 w-4" />
      </button>
      <span className="w-8 text-center text-sm font-semibold text-ink">
        {value}
      </span>
      <button
        type="button"
        aria-label={t('One more')}
        className="grid h-full w-10 place-items-center text-fg-muted hover:text-ink"
        onClick={() => onChange(value + 1)}
      >
        <Icon name="plus" className="h-4 w-4" />
      </button>
    </div>
  );
}

export function Breadcrumbs({ items }: { items: [string, string?][] }) {
  return (
    <nav
      className="mb-6 flex flex-wrap items-center gap-2 text-xs text-fg-subtle"
      aria-label={t('Breadcrumbs')}
    >
      {items.map(([label, href], i) => (
        <span key={label} className="flex items-center gap-2">
          {i ? <span>/</span> : null}
          {href ? (
            <a href={href} className="hover:text-ink">
              {t(label)}
            </a>
          ) : (
            <span className="text-fg-muted">{t(label)}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  action,
}: {
  eyebrow?: string;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
        <h2 className="text-2xl font-bold text-ink sm:text-[28px]">{title}</h2>
      </div>
      {action}
    </div>
  );
}
