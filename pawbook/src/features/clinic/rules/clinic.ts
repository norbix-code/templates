// The clinic's rules as plain functions (tested in clinic.test.ts): the week
// of visits, a pet's history, the next vaccine, and who an offer may go to.

import type {
  Condition,
  Owner,
  Person,
  Pet,
  Product,
  Treatment,
  Visit,
} from '../types';

export const DAY = 86400;

/** 00:00 UTC of the day `seconds` falls on. */
export function startOfDay(seconds: number): number {
  return Math.floor(seconds / DAY) * DAY;
}

export interface DayOfVisits {
  day: number;
  visits: Visit[];
}

/** The booked and done visits of the 7 days from `today`, one list per day, by time. */
export function weekOfVisits(visits: Visit[], today: number): DayOfVisits[] {
  const from = startOfDay(today);
  const days: DayOfVisits[] = Array.from({ length: 7 }, (_, i) => ({
    day: from + i * DAY,
    visits: [],
  }));
  for (const v of visits) {
    if (v.status === 'cancelled') continue;
    const i = Math.floor((v.date - from) / DAY);
    if (i >= 0 && i < 7) days[i].visits.push(v);
  }
  for (const d of days) d.visits.sort((a, b) => a.date - b.date);
  return days;
}

/** A pet's visits, newest first. */
export function historyOf(petId: string, visits: Visit[]): Visit[] {
  return visits.filter((v) => v.pet === petId).sort((a, b) => b.date - a.date);
}

/** The pet's open visit: booked for today or earlier and not finished yet. */
export function openVisit(
  petId: string,
  visits: Visit[],
  now: number,
): Visit | undefined {
  const end = startOfDay(now) + DAY;
  return visits
    .filter((v) => v.pet === petId && v.status === 'booked' && v.date < end)
    .sort((a, b) => a.date - b.date)[0];
}

/** The pet's next booked visit after now. */
export function nextBooked(
  petId: string,
  visits: Visit[],
  now: number,
): Visit | undefined {
  return visits
    .filter((v) => v.pet === petId && v.status === 'booked' && v.date >= now)
    .sort((a, b) => a.date - b.date)[0];
}

/** Add whole months to a date (the day kept where the month has it). */
export function addMonths(seconds: number, months: number): number {
  const d = new Date(seconds * 1000);
  const target = new Date(
    Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth() + months,
      1,
      d.getUTCHours(),
      d.getUTCMinutes(),
    ),
  );
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(d.getUTCDate(), lastDay));
  return Math.floor(target.getTime() / 1000);
}

/**
 * After a visit: when the next vaccine is due. The vaccine given that repeats
 * soonest decides; no vaccine given → null (the pet's date stays).
 */
export function nextVaccine(
  visitDate: number,
  given: Treatment[],
): { name: string; due: number } | null {
  const vaccines = given
    .filter((t) => t.kind === 'vaccine' && (t.repeat_months ?? 0) > 0)
    .sort((a, b) => (a.repeat_months ?? 0) - (b.repeat_months ?? 0));
  const first = vaccines[0];
  if (!first) return null;
  return {
    name: first.name,
    due: addMonths(startOfDay(visitDate) + 9 * 3600, first.repeat_months ?? 0),
  };
}

/** "MM-DD" of a birthday: the daily birthday task finds pets by it. */
export function birthdayKey(seconds: number): string {
  const d = new Date(seconds * 1000);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${mm}-${dd}`;
}

export interface OfferAudience {
  /** Pets that need the product (a matching need and species). */
  pets: Pet[];
  /** Their owners, once each. */
  owners: Owner[];
  /** Owners who said yes to offers: Norbix sends to these. */
  yes: Owner[];
  /** Owners who said no (or were never asked): Norbix blocks them. */
  no: Owner[];
}

/** Who an offer is for: owners of pets that need it, split by their choice. */
export function offerAudience(
  product: Product,
  pets: Pet[],
  owners: Owner[],
  people: Record<string, Person>,
): OfferAudience {
  const needs = new Set<Condition>(product.for_conditions ?? []);
  const species = new Set(product.species ?? []);
  const matching = pets.filter(
    (p) =>
      (p.conditions ?? []).some((c) => needs.has(c)) &&
      (species.size === 0 || species.has(p.species)),
  );
  const ownerIds = new Set(matching.map((p) => p.pet_owner));
  const audience = owners.filter((o) => ownerIds.has(o._id));
  const saysYes = (o: Owner) =>
    !!o.login && people[o.login] !== undefined && !people[o.login].blocksOffers;
  return {
    pets: matching,
    owners: audience,
    yes: audience.filter(saysYes),
    no: audience.filter((o) => !saysYes(o)),
  };
}
