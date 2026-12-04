// The venue map: the floor plan image (public/venue-map.svg) with every room
// record drawn over it at its map position (map_x / map_y / map_w / map_h, in
// percent). Click a room to see what is on there.

import { useState } from 'react';
import { Card, PageHeader, Spinner } from '@/components/ui';
import { EVENT } from '../event';
import { useRooms, useSlots, useTalks } from '../hooks/useConference';
import { dayLabel, orderRooms, talksBySlot } from '../rules/schedule';

export function VenueMapPage() {
  const rooms = useRooms();
  const slots = useSlots();
  const talks = useTalks();
  const [picked, setPicked] = useState<string | null>(null);

  if (rooms.loading) return <Spinner label="Loading the map…" />;
  const ordered = orderRooms(rooms.items);
  const room = ordered.find((r) => r._id === picked) ?? null;
  const placed = talksBySlot(talks.items);
  const program = room
    ? slots.items
        .filter((s) => s.room === room._id && placed.has(s._id))
        .sort(
          (a, b) =>
            a.day.localeCompare(b.day) || a.starts.localeCompare(b.starts),
        )
    : [];

  return (
    <div>
      <PageHeader title="Venue map" subtitle={EVENT.place} />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="p-3">
          <div className="relative w-full">
            <img
              src="/venue-map.svg"
              alt={`Floor plan of ${EVENT.place}`}
              className="block w-full select-none"
              draggable={false}
            />
            {ordered.map((r) => (
              <button
                key={r._id}
                type="button"
                onClick={() => setPicked(r._id)}
                style={{
                  left: `${r.map_x}%`,
                  top: `${r.map_y}%`,
                  width: `${r.map_w}%`,
                  height: `${r.map_h}%`,
                }}
                className={`absolute flex flex-col items-center justify-center rounded-token border-2 text-center transition ${
                  picked === r._id
                    ? 'border-accent bg-accent/25'
                    : 'border-brand/60 bg-brand/10 hover:bg-brand/20'
                }`}
              >
                <span className="text-xs font-semibold text-brand md:text-sm">
                  {r.name}
                </span>
                <span className="hidden text-[11px] text-fg-muted md:block">
                  {r.capacity} seats
                </span>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          {room ? (
            <div>
              <h2 className="text-lg font-semibold text-fg">{room.name}</h2>
              <p className="text-sm text-fg-muted">
                {room.floor} · {room.capacity} seats
              </p>
              {room.note && <p className="mt-2 text-sm text-fg">{room.note}</p>}
              <h3 className="mt-4 text-sm font-semibold uppercase text-fg-subtle">
                On stage here
              </h3>
              <ul className="mt-2 space-y-2 text-sm">
                {program.map((s) => {
                  const t = placed.get(s._id);
                  return (
                    <li key={s._id}>
                      <div className="text-xs text-fg-subtle">
                        {dayLabel(s.day)} {s.starts}–{s.ends}
                      </div>
                      <div className="font-medium text-fg">{t?.title}</div>
                      <div className="text-fg-muted">{t?.speaker_name}</div>
                    </li>
                  );
                })}
                {program.length === 0 && (
                  <li className="text-fg-muted">Nothing yet.</li>
                )}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-fg-muted">
              Click a room on the map to see what is on there.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
