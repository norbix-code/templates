import { describe, expect, it } from 'vitest';
import type { Card, Offer, PartGroup } from '../types';
import {
  checkedOffers,
  countCards,
  hostOf,
  normaliseUrl,
  pageText,
  priceSeen,
  openCardsByPerson,
  percentDone,
  toColumns,
} from './board';

const group = (id: string, position: number): PartGroup => ({
  _id: id,
  name: id,
  car: 'car1',
  position,
});

const card = (id: string, over: Partial<Card> = {}): Card => ({
  _id: id,
  title: id,
  car: 'car1',
  part_group: 'g1',
  assignee_kind: 'person',
  status: 'todo',
  ...over,
});

const offer = (rank: number, url: string): Offer => ({
  _id: `o${rank}`,
  card: 'c1',
  rank,
  shop: `Shop ${rank}`,
  url,
});

const SEARCH = [
  'Title: Front grille > Shop A',
  'URL: https://shop-a.example.com/product/grille-1967',
  'Highlights: $75.99',
  '---',
  'Title: Grille',
  'URL: https://www.shop-b.example.com/grille/',
  'Price Now $74.95',
].join('\n');

describe('toColumns', () => {
  it('makes one column per group in order, cards in their order', () => {
    const cols = toColumns(
      [group('g2', 1), group('g1', 0)],
      [
        card('b', { position: 2 }),
        card('a', { position: 1 }),
        card('c', { part_group: 'g2' }),
      ],
    );
    expect(cols.map((c) => c.group._id)).toEqual(['g1', 'g2']);
    expect(cols[0].cards.map((c) => c._id)).toEqual(['a', 'b']);
    expect(cols[1].cards.map((c) => c._id)).toEqual(['c']);
  });

  it('keeps an empty group as an empty column', () => {
    expect(toColumns([group('g1', 0)], [])[0].cards).toEqual([]);
  });
});

describe('countCards and percentDone', () => {
  const cards = [
    card('1', { status: 'done' }),
    card('2', { status: 'done' }),
    card('3', { status: 'in_progress' }),
    card('4', { status: 'waiting_for_part' }),
    card('5', { status: 'offers_ready', assignee_kind: 'ai' }),
    card('6', { status: 'search_failed', assignee_kind: 'ai' }),
    card('7', { status: 'searching', assignee_kind: 'ai' }),
    card('8'),
  ];

  it('counts every state', () => {
    expect(countCards(cards)).toEqual({
      total: 8,
      done: 2,
      inProgress: 1,
      waitingForPart: 1,
      offersReady: 1,
      searching: 1,
      todo: 2,
    });
  });

  it('gives the done share as a whole percent', () => {
    expect(percentDone(cards)).toBe(25);
    expect(percentDone([])).toBe(0);
  });
});

describe('openCardsByPerson', () => {
  it('counts open person cards per mechanic, not done or AI cards', () => {
    const counts = openCardsByPerson([
      card('1', { assignee: 'usr_a' }),
      card('2', { assignee: 'usr_a', status: 'done' }),
      card('3', { assignee: 'usr_b', status: 'in_progress' }),
      card('4', { assignee_kind: 'ai' }),
    ]);
    expect(Object.fromEntries(counts)).toEqual({ usr_a: 1, usr_b: 1 });
  });
});

describe('checkedOffers', () => {
  it('keeps offers whose link the search returned, best rank first', () => {
    const shown = checkedOffers(
      [
        offer(2, 'https://shop-b.example.com/grille'),
        offer(1, 'https://shop-a.example.com/product/grille-1967'),
      ],
      SEARCH,
    );
    expect(shown.map((o) => o.rank)).toEqual([1, 2]);
  });

  it('leaves out an offer whose link is not in the search answer', () => {
    const shown = checkedOffers(
      [
        offer(1, 'https://shop-a.example.com/product/grille-1967'),
        offer(2, 'https://made-up-shop.example.com/grille'),
      ],
      SEARCH,
    );
    expect(shown.map((o) => o.shop)).toEqual(['Shop 1']);
  });

  it('shows nothing without a saved search answer', () => {
    expect(
      checkedOffers([offer(1, 'https://shop-a.example.com/x')], undefined),
    ).toEqual([]);
  });

  it('does not accept a link that only appears in the page text', () => {
    const text =
      'URL: https://shop-a.example.com/a\nSee also https://other.example.com/b';
    expect(
      checkedOffers([offer(1, 'https://other.example.com/b')], text),
    ).toEqual([]);
  });
});

describe('normaliseUrl and hostOf', () => {
  it('ignores scheme, www and a trailing slash', () => {
    expect(normaliseUrl('https://www.Shop.example.com/a/')).toBe(
      'shop.example.com/a',
    );
  });

  it('gives the host of a link', () => {
    expect(hostOf('https://www.cjponyparts.com/grille/p/G3/')).toBe(
      'cjponyparts.com',
    );
    expect(hostOf('not a url')).toBe('not a url');
  });
});

describe('pageText and priceSeen', () => {
  const priced = (url: string, value: number, text?: string): Offer => ({
    ...offer(1, url),
    price: { value, currency: 'USD' },
    price_text: text,
  });

  it('cuts out the text of one page', () => {
    const text = pageText(SEARCH, 'https://shop-b.example.com/grille');
    expect(text).toContain('$74.95');
    expect(text).not.toContain('$75.99');
  });

  it('accepts a price written on that page', () => {
    expect(
      priceSeen(
        priced('https://shop-b.example.com/grille', 74.95, '$74.95'),
        SEARCH,
      ),
    ).toBe(true);
    expect(
      priceSeen(
        priced('https://shop-a.example.com/product/grille-1967', 75.99),
        SEARCH,
      ),
    ).toBe(true);
  });

  it("refuses a price that is on another shop's page", () => {
    expect(
      priceSeen(
        priced('https://shop-b.example.com/grille', 75.99, '$75.99'),
        SEARCH,
      ),
    ).toBe(false);
  });

  it('refuses a price when the search has no such page or no text', () => {
    expect(
      priceSeen(priced('https://x.example.com/', 1, '$1.00'), SEARCH),
    ).toBe(false);
    expect(
      priceSeen(priced('https://shop-b.example.com/grille', 74.95), undefined),
    ).toBe(false);
  });
});
