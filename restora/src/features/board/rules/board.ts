// Plain functions the board pages use: columns, counts, and the check that an
// offer on a card really came from the web search.

import type { Card, CardState, Offer, PartGroup } from '../types';

export interface Column {
  group: PartGroup;
  cards: Card[];
}

const byPosition = <T extends { position?: number }>(a: T, b: T) =>
  (a.position ?? 0) - (b.position ?? 0);

/** One column per part group, in the group's order; cards in their order. */
export function toColumns(groups: PartGroup[], cards: Card[]): Column[] {
  return [...groups].sort(byPosition).map((group) => ({
    group,
    cards: cards.filter((c) => c.part_group === group._id).sort(byPosition),
  }));
}

export interface BoardCounts {
  total: number;
  done: number;
  inProgress: number;
  waitingForPart: number;
  /** AI cards whose offers wait for Ray's decision. */
  offersReady: number;
  /** AI cards being searched right now. */
  searching: number;
  todo: number;
}

/** The counters at the top of the board. */
export function countCards(cards: Card[]): BoardCounts {
  const is = (s: CardState) => cards.filter((c) => c.status === s).length;
  return {
    total: cards.length,
    done: is('done'),
    inProgress: is('in_progress'),
    waitingForPart: is('waiting_for_part'),
    offersReady: is('offers_ready'),
    searching: is('searching'),
    todo: is('todo') + is('search_failed'),
  };
}

/** Done cards as a whole percent of all cards (0 for an empty board). */
export function percentDone(cards: Card[]): number {
  if (cards.length === 0) return 0;
  return Math.round((countCards(cards).done / cards.length) * 100);
}

/** Cards of one mechanic, by how many are open. */
export function openCardsByPerson(cards: Card[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const c of cards) {
    if (c.assignee_kind !== 'person' || !c.assignee || c.status === 'done')
      continue;
    out.set(c.assignee, (out.get(c.assignee) ?? 0) + 1);
  }
  return out;
}

/** A link in a comparable form: no scheme, no "www.", no trailing slash. */
export function normaliseUrl(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/[/#?]+$/, '')
    .toLowerCase();
}

/**
 * The offers of a card that can be shown: only those whose link is one of the
 * URL lines of the search answer saved on the card, best rank first. An offer
 * whose link the search never returned (a model that made one up) is left out.
 */
export function checkedOffers(
  offers: Offer[],
  searchResults: string | undefined,
): Offer[] {
  if (!searchResults) return [];
  const found = new Set(
    [...searchResults.matchAll(/^URL:\s*(\S+)/gim)].map((m) =>
      normaliseUrl(m[1]),
    ),
  );
  return offers
    .filter((o) => found.has(normaliseUrl(o.url)))
    .sort((a, b) => a.rank - b.rank);
}

/**
 * The search text of one page: from its URL line to the next page. Empty when
 * the search did not return that link.
 */
export function pageText(searchResults: string, url: string): string {
  const pages = searchResults.split(/^(?=Title:)/m);
  const want = normaliseUrl(url);
  const page = pages.find((p) => {
    const m = /^URL:\s*(\S+)/m.exec(p);
    return m && normaliseUrl(m[1]) === want;
  });
  return page ?? '';
}

/**
 * Whether the offer's price is really on its page in the search text: the
 * price as written ("$74.95") or the number itself ("74.95"). A price the
 * search did not show is not shown; the page has the price.
 */
export function priceSeen(
  offer: Offer,
  searchResults: string | undefined,
): boolean {
  if (!searchResults) return false;
  const page = pageText(searchResults, offer.url).replace(/\s+/g, ' ');
  if (!page) return false;
  const text = offer.price_text?.replace(/\s+/g, ' ').trim();
  if (text && page.includes(text)) return true;
  const value = offer.price?.value;
  if (typeof value !== 'number') return false;
  const fixed = value.toFixed(2);
  return page.includes(fixed) || page.includes(fixed.replace('.', ','));
}

/** The shop's web address without scheme and path, for a short label. */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
