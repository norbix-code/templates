// The conference itself: its name, place and dates, and the ticket on sale.
// Made up for the example; change them for your own event.

export const EVENT = {
  name: 'Northsea DevDays 2027',
  place: 'Maaskade Conference Centre, Rotterdam',
  days: ['2027-03-18', '2027-03-19'],
  /** For the dashboard line "400 seats". */
  seats: 400,
} as const;

export const TICKET_KIND = 'Two-day pass';
export const TICKET_PRICE_EUR = 249;

/** The talk tracks a speaker picks from. */
export const TRACKS = [
  'Web',
  'Cloud & infrastructure',
  'AI in practice',
  'Data',
  'Mobile',
  'Teams & craft',
];

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const;
