// The records of the board as Norbix stores them (collections cars,
// part_groups, cards, offers; schemas in norbix/*.schema.json).

export const COLLECTIONS = {
  cars: 'cars',
  groups: 'part_groups',
  cards: 'cards',
  offers: 'offers',
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

interface RecordMeta {
  _id: string;
  _meta?: { createdOn?: number; modifiedOn?: number };
}

export interface Car extends RecordMeta {
  name: string;
  /** What the AI step writes into a web search (year, make, model, body). */
  search_name: string;
  year?: number;
  body?: string;
  colour?: string;
  customer?: string;
  arrived_on?: number;
  notes?: string;
}

/** One board column: a part group of one car. */
export interface PartGroup extends RecordMeta {
  name: string;
  car: string;
  position?: number;
}

export type AssigneeKind = 'person' | 'ai';

export const CARD_STATES = [
  'todo',
  'in_progress',
  'waiting_for_part',
  'searching',
  'offers_ready',
  'search_failed',
  'done',
] as const;

export type CardState = (typeof CARD_STATES)[number];

export interface Card extends RecordMeta {
  title: string;
  details?: string;
  car: string;
  part_group: string;
  position?: number;
  assignee_kind: AssigneeKind;
  /** The mechanic (usr_…); person cards only. */
  assignee?: string;
  status: CardState;
  /** AI cards: the part in plain words; the workflow adds the car. */
  part_name?: string;
  /** Photo file ids (Norbix Files). */
  photos?: string[];
  /** The search answer as it came back; offers are checked against it. */
  search_results?: string;
  ai_summary?: string;
  ai_error?: string;
  /** The offer Ray chose (an id of `offers`). */
  chosen_offer?: string;
  done_note?: string;
}

export type OfferCondition = 'new' | 'reproduction' | 'used' | 'unknown';

export interface Offer extends RecordMeta {
  card: string;
  rank: number;
  shop: string;
  product_title?: string;
  url: string;
  price?: { value?: number; currency?: string };
  price_text?: string;
  condition?: OfferCondition;
  why?: string;
}

/** A project user who can be given a card. */
export interface Mechanic {
  id: string;
  name: string;
}
