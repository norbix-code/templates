// Small pieces the board pages share: the word mark, the state badge, a
// person's initials, the AI chip.

import type { CardState } from '../types';
import { STATE_LABEL, STATE_TONE } from '../text';

/** The app's name as its logo: a bold word in the brand colours. */
export function WordMark({ size = 'lg' }: { size?: 'lg' | 'xl' }) {
  return (
    <span
      className={[
        'bg-gradient-to-r from-brand to-accent bg-clip-text font-extrabold tracking-tight text-transparent',
        size === 'xl' ? 'text-4xl' : 'text-3xl',
      ].join(' ')}
    >
      Restora
    </span>
  );
}

export function StateBadge({ state }: { state: CardState }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ${STATE_TONE[state]}`}
    >
      {state === 'searching' && (
        <span className="mr-1 h-2 w-2 animate-pulse rounded-full bg-indigo-500" />
      )}
      {STATE_LABEL[state]}
    </span>
  );
}

/** "DV" for Daan de Vries. */
export function initialsOf(name: string): string {
  const parts = name.split(' ').filter(Boolean);
  const first = parts[0]?.[0] ?? '?';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

export function PersonChip({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent/10 text-[10px] font-semibold text-accent">
        {initialsOf(name)}
      </span>
      {name.split(' ')[0]}
    </span>
  );
}

export function AiChip() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-brand to-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
      ✦ AI
    </span>
  );
}
