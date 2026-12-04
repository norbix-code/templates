// The conference's records, as Norbix stores them. One collection each;
// a link to another record is that record's id (a plain string), and a person
// with a login carries their Membership user id (usr_…).

/** The collection names in the Norbix project. */
export const COLLECTIONS = {
  speakers: 'speakers',
  talks: 'talks',
  rooms: 'rooms',
  slots: 'slots',
  tickets: 'tickets',
  attendees: 'attendees',
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

/** What every record has. */
export interface RecordBase {
  _id: string;
  _meta?: { createdOn?: number; updatedOn?: number };
}

export interface Room extends RecordBase {
  name: string;
  floor: string;
  capacity: number;
  /** Where the room is on the venue map, in percent of the map's width/height. */
  map_x: number;
  map_y: number;
  map_w: number;
  map_h: number;
  /** A short line for the map ("Main hall, ground floor, step-free"). */
  note?: string;
}

/** One time in one room. A talk sits in at most one slot. */
export interface Slot extends RecordBase {
  /** The day, YYYY-MM-DD. */
  day: string;
  /** HH:MM, local time at the venue. */
  starts: string;
  ends: string;
  /** The room's id. */
  room: string;
}

export interface Speaker extends RecordBase {
  name: string;
  email: string;
  company?: string;
  country?: string;
  bio?: string;
  /** The speaker's login (usr_…), once they have one. */
  user?: string;
}

export type TalkStatus = 'submitted' | 'in_review' | 'accepted' | 'declined';

export interface Talk extends RecordBase {
  title: string;
  abstract: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  track: string;
  /** The speaker's id. */
  speaker: string;
  /** Copied from the speaker when the talk is saved: the emails greet by them. */
  speaker_name: string;
  speaker_email: string;
  status: TalkStatus;
  /** The slot's id, once the talk is in the schedule. */
  slot?: string;
  /** The slides, stored in Norbix Files (one file id). */
  slides?: string[];
  slides_name?: string;
  /** What the organiser wrote when deciding. */
  review_note?: string;
  /** Who sent the proposal (usr_…). */
  submitted_by?: string;
}

export interface Attendee extends RecordBase {
  name: string;
  email: string;
  company?: string;
  user?: string;
  /** The talks this attendee wants to see (talk ids): their room plan. */
  plan?: string[];
}

export type TicketStatus = 'reserved' | 'paid' | 'cancelled';

export interface Ticket extends RecordBase {
  /** The attendee's id. */
  attendee: string;
  attendee_name: string;
  email: string;
  kind: string;
  /** Norbix's money field: the amount and its currency together. */
  price: { value: number; currency: 'EUR' };
  status: TicketStatus;
  /** Who bought it (usr_…). */
  buyer?: string;
  /** The card payment that paid it (Stripe's id, set when the payment arrives). */
  payment_ref?: string;
  /** When it was paid (unix seconds). */
  paid_at?: number;
}
