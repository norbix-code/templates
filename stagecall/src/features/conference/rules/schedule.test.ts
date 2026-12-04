import { describe, expect, it } from 'vitest';
import type { Room, Slot, Talk } from '../types';
import {
  buildGrid,
  clashes,
  dayLabel,
  freeSlots,
  planLines,
  slotLabel,
} from './schedule';

const room = (id: string, name: string, capacity: number): Room => ({
  _id: id,
  name,
  floor: 'Ground',
  capacity,
  map_x: 0,
  map_y: 0,
  map_w: 10,
  map_h: 10,
});
const slot = (
  id: string,
  day: string,
  starts: string,
  ends: string,
  r: string,
): Slot => ({
  _id: id,
  day,
  starts,
  ends,
  room: r,
});
const talk = (
  id: string,
  s: string | undefined,
  status: Talk['status'] = 'accepted',
): Talk => ({
  _id: id,
  title: `Talk ${id}`,
  abstract: '',
  level: 'Beginner',
  track: 'Web',
  speaker: 'sp1',
  speaker_name: 'Ada',
  speaker_email: 'ada@example.com',
  status,
  slot: s,
});

const rooms = [room('r2', 'Dock Room', 80), room('r1', 'Harbour Hall', 400)];
const slots = [
  slot('s1', '2027-03-18', '09:30', '10:15', 'r1'),
  slot('s2', '2027-03-18', '09:30', '10:15', 'r2'),
  slot('s3', '2027-03-18', '10:30', '11:15', 'r1'),
  slot('s4', '2027-03-19', '09:30', '10:15', 'r1'),
];

describe('buildGrid', () => {
  it('lays out days, times and rooms (biggest room first)', () => {
    const grid = buildGrid(rooms, slots, [talk('t1', 's2'), talk('t2', 's3')]);
    expect(grid.map((d) => d.day)).toEqual(['2027-03-18', '2027-03-19']);
    const first = grid[0];
    expect(first.rows.map((r) => r.starts)).toEqual(['09:30', '10:30']);
    // Harbour Hall (400) is the first column
    expect(first.rows[0].cells[0]?.slot._id).toBe('s1');
    expect(first.rows[0].cells[0]?.talk).toBeUndefined();
    expect(first.rows[0].cells[1]?.talk?._id).toBe('t1');
    // no slot in the Dock Room at 10:30
    expect(first.rows[1].cells[1]).toBeUndefined();
  });

  it('shows only accepted talks', () => {
    const grid = buildGrid(rooms, slots, [talk('t1', 's1', 'in_review')]);
    expect(grid[0].rows[0].cells[0]?.talk).toBeUndefined();
  });
});

describe('freeSlots', () => {
  it('leaves out taken slots but keeps the talk’s own', () => {
    const t1 = talk('t1', 's1');
    const free = freeSlots(slots, [t1, talk('t2', 's2')], t1).map((s) => s._id);
    expect(free).toEqual(['s1', 's3', 's4']);
  });
});

describe('labels', () => {
  it('names the day and the slot', () => {
    expect(dayLabel('2027-03-18')).toBe('Thu 18 Mar');
    expect(slotLabel(slots[2], rooms)).toBe(
      'Thu 18 Mar, 10:30–11:15, Harbour Hall',
    );
  });
});

describe('planLines and clashes', () => {
  const talks = [
    talk('t1', 's1'),
    talk('t2', 's2'),
    talk('t3', 's4'),
    talk('t4', undefined),
  ];

  it('orders the plan by time and skips unplaced talks', () => {
    const lines = planLines(['t3', 't1', 't4'], talks, slots, rooms);
    expect(lines.map((l) => l.talk._id)).toEqual(['t1', 't3']);
    expect(lines[0].room?.name).toBe('Harbour Hall');
  });

  it('finds two talks at the same time', () => {
    const lines = planLines(['t1', 't2', 't3'], talks, slots, rooms);
    const found = clashes(lines);
    expect(found).toHaveLength(1);
    expect(found[0].map((l) => l.talk._id)).toEqual(['t1', 't2']);
  });
});
