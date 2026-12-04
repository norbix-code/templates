import { describe, expect, it } from 'vitest';
import {
  DAY,
  addMonths,
  birthdayKey,
  historyOf,
  nextVaccine,
  offerAudience,
  openVisit,
  weekOfVisits,
} from './clinic';
import { ageText, formatTime, relativeDays } from '../text';
import type { Owner, Person, Pet, Product, Treatment, Visit } from '../types';

// Wed 2 Dec 2026 00:00 UTC
const TODAY = Date.UTC(2026, 11, 2) / 1000;

const visit = (
  id: string,
  pet: string,
  days: number,
  status: Visit['status'] = 'booked',
): Visit => ({
  _id: id,
  pet,
  date: TODAY + days * DAY + 10 * 3600,
  status,
});

describe('weekOfVisits', () => {
  it('puts visits on their day, by time, and leaves out other weeks and cancelled ones', () => {
    const visits = [
      visit('a', 'p1', 0),
      { ...visit('b', 'p2', 0), date: TODAY + 9 * 3600 },
      visit('c', 'p3', 6),
      visit('d', 'p4', 7),
      visit('e', 'p5', -1, 'done'),
      visit('f', 'p6', 2, 'cancelled'),
    ];
    const week = weekOfVisits(visits, TODAY + 3600);
    expect(week).toHaveLength(7);
    expect(week[0].visits.map((v) => v._id)).toEqual(['b', 'a']);
    expect(week[6].visits.map((v) => v._id)).toEqual(['c']);
    expect(week.flatMap((d) => d.visits)).toHaveLength(3);
  });
});

describe('a pet history', () => {
  const visits = [
    visit('old', 'p1', -40, 'done'),
    visit('today', 'p1', 0),
    visit('next', 'p1', 30),
    visit('x', 'p2', 0),
  ];

  it('lists the newest first', () => {
    expect(historyOf('p1', visits).map((v) => v._id)).toEqual([
      'next',
      'today',
      'old',
    ]);
  });

  it('finds the visit to finish today, not the one next month', () => {
    expect(openVisit('p1', visits, TODAY + 8 * 3600)?._id).toBe('today');
    expect(openVisit('p2', [], TODAY)).toBeUndefined();
  });
});

describe('dates', () => {
  it('adds months and keeps the day where the month has it', () => {
    expect(
      new Date(addMonths(Date.UTC(2026, 0, 31) / 1000, 1) * 1000).toISOString(),
    ).toBe('2026-02-28T00:00:00.000Z');
    expect(new Date(addMonths(TODAY, 12) * 1000).toISOString()).toBe(
      '2027-12-02T00:00:00.000Z',
    );
  });

  it('writes a birthday as MM-DD', () => {
    expect(birthdayKey(Date.UTC(2022, 11, 2) / 1000)).toBe('12-02');
    expect(birthdayKey(Date.UTC(2020, 2, 9) / 1000)).toBe('03-09');
  });

  it('says an age and a distance in plain words', () => {
    expect(ageText(Date.UTC(2022, 11, 2) / 1000, TODAY)).toBe('4 years');
    expect(ageText(Date.UTC(2026, 3, 20) / 1000, TODAY)).toBe('7 months');
    expect(relativeDays(TODAY + 7 * DAY, TODAY + 3600)).toBe('in 7 days');
    expect(relativeDays(TODAY + DAY + 60, TODAY)).toBe('tomorrow');
    expect(formatTime(TODAY + 10.5 * 3600)).toBe('10:30');
  });
});

describe('nextVaccine', () => {
  const t = (
    name: string,
    kind: Treatment['kind'],
    repeat?: number,
  ): Treatment => ({
    _id: name,
    name,
    kind,
    repeat_months: repeat,
  });

  it('takes the vaccine given that repeats soonest', () => {
    const next = nextVaccine(TODAY + 10 * 3600, [
      t('Rabies vaccine', 'vaccine', 36),
      t('DHPP vaccine', 'vaccine', 12),
      t('Blood test', 'test'),
    ]);
    expect(next?.name).toBe('DHPP vaccine');
    expect(new Date((next?.due ?? 0) * 1000).toISOString()).toBe(
      '2027-12-02T09:00:00.000Z',
    );
  });

  it('gives nothing when no vaccine was given', () => {
    expect(nextVaccine(TODAY, [t('Nail trim', 'procedure')])).toBeNull();
  });
});

describe('offerAudience', () => {
  const owner = (id: string, login?: string): Owner => ({
    _id: id,
    first_name: id,
    last_name: 'X',
    login,
  });
  const pet = (
    id: string,
    ownerId: string,
    conditions: Pet['conditions'],
    species: Pet['species'] = 'dog',
  ): Pet => ({
    _id: id,
    name: id,
    species,
    pet_owner: ownerId,
    conditions,
  });
  const product: Product = {
    _id: 'food',
    name: 'Gentle Tummy dry food',
    kind: 'food',
    species: ['dog', 'cat'],
    for_conditions: ['sensitive_stomach'],
  };
  const people: Record<string, Person> = {
    u1: { id: 'u1', name: 'A', blocksOffers: false },
    u2: { id: 'u2', name: 'B', blocksOffers: true },
    u3: { id: 'u3', name: 'C', blocksOffers: false },
  };

  it('takes owners of pets that need it once, and splits them by their choice', () => {
    const owners = [
      owner('o1', 'u1'),
      owner('o2', 'u2'),
      owner('o3', 'u3'),
      owner('o4'),
    ];
    const pets = [
      pet('bella', 'o1', ['sensitive_stomach']),
      pet('milo', 'o1', ['sensitive_stomach'], 'cat'),
      pet('luna', 'o2', ['sensitive_stomach', 'senior'], 'cat'),
      pet('rocky', 'o3', ['joint_care']),
      pet('pip', 'o4', ['sensitive_stomach'], 'rabbit'),
    ];
    const a = offerAudience(product, pets, owners, people);
    expect(a.pets.map((p) => p._id)).toEqual(['bella', 'milo', 'luna']);
    expect(a.owners.map((o) => o._id)).toEqual(['o1', 'o2']);
    expect(a.yes.map((o) => o._id)).toEqual(['o1']);
    expect(a.no.map((o) => o._id)).toEqual(['o2']);
  });

  it('counts an owner without a Norbix person as not asked', () => {
    const a = offerAudience(
      product,
      [pet('p', 'o4', ['sensitive_stomach'])],
      [owner('o4')],
      people,
    );
    expect(a.no.map((o) => o._id)).toEqual(['o4']);
  });
});
