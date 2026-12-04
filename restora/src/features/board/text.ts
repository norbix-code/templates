// Every word a person reads about a card's state, and money and date formats.

import type { AssigneeKind, Card, CardState, OfferCondition } from './types';

export const STATE_LABEL: Record<CardState, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  waiting_for_part: 'Waiting for a part',
  searching: 'AI is searching',
  offers_ready: 'Offers ready',
  search_failed: 'Search failed',
  done: 'Done',
};

/** Tailwind classes of the state badge. */
export const STATE_TONE: Record<CardState, string> = {
  todo: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-amber-100 text-amber-800',
  waiting_for_part: 'bg-orange-100 text-orange-800',
  searching: 'bg-indigo-100 text-indigo-800',
  offers_ready: 'bg-sky-100 text-sky-800',
  search_failed: 'bg-red-100 text-red-800',
  done: 'bg-emerald-100 text-emerald-800',
};

/** The states a mechanic can move their own card to. */
export const PERSON_STATES: CardState[] = [
  'todo',
  'in_progress',
  'waiting_for_part',
  'done',
];

export const KIND_LABEL: Record<AssigneeKind, string> = {
  person: 'Mechanic',
  ai: 'AI',
};

export const CONDITION_LABEL: Record<OfferCondition, string> = {
  new: 'New',
  reproduction: 'Reproduction',
  used: 'Used',
  unknown: 'Condition not shown',
};

/** "$75.99" / "€74.95": the price as a person reads it. */
export function money(value?: number, currency?: string): string {
  if (value === undefined || value === null || !currency) return '';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

/** "24 Nov 2026" from epoch seconds (Norbix date fields). */
export function day(epochSeconds?: number): string {
  if (!epochSeconds) return '';
  return new Date(epochSeconds * 1000).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** What an AI card says under its title. */
export function aiLine(card: Card): string {
  switch (card.status) {
    case 'searching':
      return 'Searching the web and comparing offers…';
    case 'offers_ready':
      return card.chosen_offer
        ? 'Ray chose an offer.'
        : 'Three best offers on the card. Ray decides.';
    case 'search_failed':
      return 'The search did not finish. Try again.';
    case 'done':
      return 'Bought and done.';
    default:
      return card.part_name ? `Find: ${card.part_name}` : 'Find this part';
  }
}
