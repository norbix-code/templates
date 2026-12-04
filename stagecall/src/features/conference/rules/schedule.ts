// The schedule as plain functions (no Norbix, no React), so they are easy to
// test: the grid of days × times × rooms, which slots are free, and an
// attendee's room plan.

import type { Room, Slot, Talk } from '../types';

export interface GridCell {
  slot: Slot;
  talk?: Talk;
}

export interface GridRow {
  starts: string;
  ends: string;
  /** One cell per room, in the rooms' order; undefined: no slot in that room then. */
  cells: (GridCell | undefined)[];
}

export interface GridDay {
  day: string;
  rows: GridRow[];
}

/** Rooms in a steady order: the biggest first (the main hall leads). */
export function orderRooms(rooms: Room[]): Room[] {
  return [...rooms].sort(
    (a, b) => b.capacity - a.capacity || a.name.localeCompare(b.name),
  );
}

/** The talk placed in each slot (slot id → talk). Only accepted talks count. */
export function talksBySlot(talks: Talk[]): Map<string, Talk> {
  const map = new Map<string, Talk>();
  for (const talk of talks) {
    if (talk.slot && talk.status === 'accepted') map.set(talk.slot, talk);
  }
  return map;
}

/** The grid the schedule page draws. */
export function buildGrid(
  rooms: Room[],
  slots: Slot[],
  talks: Talk[],
): GridDay[] {
  const ordered = orderRooms(rooms);
  const placed = talksBySlot(talks);
  const days = [...new Set(slots.map((s) => s.day))].sort();

  return days.map((day) => {
    const ofDay = slots.filter((s) => s.day === day);
    const times = [
      ...new Set(ofDay.map((s) => `${s.starts}|${s.ends}`)),
    ].sort();
    const rows = times.map((time) => {
      const [starts, ends] = time.split('|');
      const cells = ordered.map((room) => {
        const slot = ofDay.find(
          (s) => s.room === room._id && s.starts === starts && s.ends === ends,
        );
        return slot ? { slot, talk: placed.get(slot._id) } : undefined;
      });
      return { starts, ends, cells };
    });
    return { day, rows };
  });
}

/** Slots no accepted talk sits in (the given talk's own slot counts as free). */
export function freeSlots(slots: Slot[], talks: Talk[], talk?: Talk): Slot[] {
  const placed = talksBySlot(talks);
  return slots
    .filter((s) => {
      const there = placed.get(s._id);
      return !there || there._id === talk?._id;
    })
    .sort(compareSlots);
}

export function compareSlots(a: Slot, b: Slot): number {
  return (
    a.day.localeCompare(b.day) ||
    a.starts.localeCompare(b.starts) ||
    a.room.localeCompare(b.room)
  );
}

/** "Thu 18 Mar" from "2027-03-18". */
export function dayLabel(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

/** "Thu 18 Mar, 10:30–11:15, Harbour Hall". */
export function slotLabel(slot: Slot, rooms: Room[]): string {
  const room = rooms.find((r) => r._id === slot.room);
  return `${dayLabel(slot.day)}, ${slot.starts}–${slot.ends}, ${room?.name ?? 'a room'}`;
}

export interface PlanLine {
  talk: Talk;
  slot: Slot;
  room?: Room;
}

/** An attendee's chosen talks, in time order, with where each one is. */
export function planLines(
  plan: string[] | undefined,
  talks: Talk[],
  slots: Slot[],
  rooms: Room[],
): PlanLine[] {
  const lines: PlanLine[] = [];
  for (const id of plan ?? []) {
    const talk = talks.find((t) => t._id === id);
    const slot = talk?.slot && slots.find((s) => s._id === talk.slot);
    if (!talk || !slot) continue;
    lines.push({ talk, slot, room: rooms.find((r) => r._id === slot.room) });
  }
  return lines.sort((a, b) => compareSlots(a.slot, b.slot));
}

/** Two chosen talks at the same time: the attendee can see only one. */
export function clashes(lines: PlanLine[]): [PlanLine, PlanLine][] {
  const out: [PlanLine, PlanLine][] = [];
  for (let i = 0; i < lines.length; i += 1) {
    for (let j = i + 1; j < lines.length; j += 1) {
      const a = lines[i].slot;
      const b = lines[j].slot;
      if (a.day === b.day && a.starts < b.ends && b.starts < a.ends) {
        out.push([lines[i], lines[j]]);
      }
    }
  }
  return out;
}
