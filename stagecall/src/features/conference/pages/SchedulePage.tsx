// The schedule: one grid per day, a column per room, a row per time.
//   an organiser clicks a talk to move it (or an empty slot to fill it);
//   an attendee adds talks to their room plan;
//   a speaker sees where their talk is.

import { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Modal,
  PageHeader,
  Select,
  Spinner,
} from '@/components/ui';
import { useMoveTalkMutation, useSavePlanMutation } from '../api/conferenceApi';
import { EVENT } from '../event';
import {
  useOwnAttendee,
  useRooms,
  useSlots,
  useTalks,
} from '../hooks/useConference';
import type { Role } from '../hooks/useWho';
import {
  buildGrid,
  dayLabel,
  freeSlots,
  orderRooms,
  slotLabel,
  type GridCell,
} from '../rules/schedule';
import type { Slot, Talk } from '../types';

export function SchedulePage({
  role,
  userId,
  canMove,
}: {
  role: Role;
  userId: string;
  /** Place and move talks (an organiser; the demo manager). */
  canMove: boolean;
}) {
  const rooms = useRooms();
  const slots = useSlots();
  const talks = useTalks();
  const own = useOwnAttendee();
  const [day, setDay] = useState<string>(EVENT.days[0]);
  const [moving, setMoving] = useState<{ talk?: Talk; slot?: Slot } | null>(
    null,
  );

  const grid = useMemo(
    () => buildGrid(rooms.items, slots.items, talks.items),
    [rooms.items, slots.items, talks.items],
  );
  const ordered = orderRooms(rooms.items);
  const today = grid.find((d) => d.day === day) ?? grid[0];

  const attendee = own.items[0];
  const [savePlan] = useSavePlanMutation();
  const plan = new Set(attendee?.plan ?? []);
  const togglePlan = (talkId: string) => {
    if (!attendee) return;
    const next = new Set(plan);
    if (next.has(talkId)) next.delete(talkId);
    else next.add(talkId);
    void savePlan({ attendeeId: attendee._id, plan: [...next] });
  };

  if (rooms.loading || slots.loading || talks.loading) {
    return <Spinner label="Loading the schedule…" />;
  }

  const unplaced = talks.items.filter(
    (t) => t.status === 'accepted' && !t.slot,
  );

  return (
    <div>
      <PageHeader
        title="Schedule"
        subtitle={`${EVENT.name} · ${EVENT.place}`}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {grid.map((d) => (
          <button
            key={d.day}
            type="button"
            onClick={() => setDay(d.day)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${
              d.day === today?.day
                ? 'bg-brand text-brand-fg'
                : 'bg-surface text-fg-muted ring-1 ring-border-token'
            }`}
          >
            {dayLabel(d.day)}
          </button>
        ))}
        {canMove && (
          <span className="ml-auto text-sm text-fg-muted">
            Click a talk to move it. The speaker gets an email.
          </span>
        )}
        {role === 'attendee' && attendee && (
          <span className="ml-auto text-sm text-fg-muted">
            ★ adds a talk to your room plan.
          </span>
        )}
      </div>

      {canMove && unplaced.length > 0 && (
        <div className="mb-4">
          <Alert>
            {unplaced.length} accepted{' '}
            {unplaced.length === 1 ? 'talk has' : 'talks have'} no slot yet:{' '}
            {unplaced.map((t, i) => (
              <span key={t._id}>
                {i > 0 && ', '}
                <button
                  type="button"
                  className="font-medium underline"
                  onClick={() => setMoving({ talk: t })}
                >
                  {t.title}
                </button>
              </span>
            ))}
          </Alert>
        </div>
      )}

      {today && (
        <div className="overflow-x-auto rounded-token-lg border border-border-token bg-surface shadow-xs">
          <table className="w-full min-w-[720px] table-fixed border-collapse text-sm">
            <thead>
              <tr>
                <th className="w-24 border-b border-border-token px-3 py-3 text-left text-xs font-medium uppercase text-fg-subtle">
                  Time
                </th>
                {ordered.map((r) => (
                  <th
                    key={r._id}
                    className="border-b border-l border-border-token px-3 py-3 text-left"
                  >
                    <div className="font-semibold text-fg">{r.name}</div>
                    <div className="text-xs font-normal text-fg-subtle">
                      {r.floor} · {r.capacity} seats
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {today.rows.map((row) => (
                <tr key={row.starts}>
                  <td className="border-b border-border-token px-3 py-3 align-top font-medium text-fg-muted">
                    {row.starts}
                    <div className="text-xs font-normal text-fg-subtle">
                      –{row.ends}
                    </div>
                  </td>
                  {row.cells.map((cell, i) => (
                    <td
                      key={ordered[i]?._id ?? i}
                      className="border-b border-l border-border-token p-1.5 align-top"
                    >
                      {cell && (
                        <Cell
                          cell={cell}
                          canMove={canMove}
                          mine={cell.talk?.submitted_by === userId}
                          starred={!!cell.talk && plan.has(cell.talk._id)}
                          canStar={role === 'attendee' && !!attendee}
                          onStar={() => cell.talk && togglePlan(cell.talk._id)}
                          onOpen={() =>
                            setMoving({ talk: cell.talk, slot: cell.slot })
                          }
                        />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {moving && (
        <MoveDialog
          talk={moving.talk}
          slot={moving.slot}
          talks={talks.items}
          slots={slots.items}
          rooms={rooms.items}
          onClose={() => setMoving(null)}
        />
      )}
    </div>
  );
}

function Cell({
  cell,
  canMove,
  mine,
  starred,
  canStar,
  onStar,
  onOpen,
}: {
  cell: GridCell;
  canMove: boolean;
  mine: boolean;
  starred: boolean;
  canStar: boolean;
  onStar: () => void;
  onOpen: () => void;
}) {
  const talk = cell.talk;
  if (!talk) {
    return canMove ? (
      <button
        type="button"
        onClick={onOpen}
        className="h-full min-h-16 w-full rounded-token border border-dashed border-border-token text-xs text-fg-subtle hover:border-brand hover:text-brand"
      >
        Free
      </button>
    ) : (
      <div className="min-h-16" />
    );
  }
  const body = (
    <>
      <div className="font-medium leading-snug text-fg">{talk.title}</div>
      <div className="mt-1 text-xs text-fg-muted">{talk.speaker_name}</div>
      <div className="mt-1.5 text-[11px] uppercase tracking-wide text-accent">
        {talk.track}
      </div>
    </>
  );
  const box = `block min-h-16 w-full rounded-token border-l-4 p-2 text-left ${
    mine ? 'border-accent bg-accent/10' : 'border-brand bg-brand/5'
  }`;
  if (canMove) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className={`${box} hover:bg-brand/10`}
      >
        {body}
      </button>
    );
  }
  return (
    <div className={`${box} relative`}>
      {body}
      {canStar && (
        <button
          type="button"
          onClick={onStar}
          aria-label={starred ? 'Remove from my plan' : 'Add to my plan'}
          className={`absolute right-1.5 top-1.5 text-base ${
            starred ? 'text-accent' : 'text-fg-subtle hover:text-accent'
          }`}
        >
          {starred ? '★' : '☆'}
        </button>
      )}
    </div>
  );
}

/** Move a talk to another slot, or put an accepted talk into a free slot. */
function MoveDialog({
  talk,
  slot,
  talks,
  slots,
  rooms,
  onClose,
}: {
  talk?: Talk;
  slot?: Slot;
  talks: Talk[];
  slots: Slot[];
  rooms: Parameters<typeof slotLabel>[1];
  onClose: () => void;
}) {
  const [move, { isLoading, error }] = useMoveTalkMutation();
  const [talkId, setTalkId] = useState<string | null>(talk?._id ?? null);
  const [slotId, setSlotId] = useState<string | null>(slot?._id ?? null);
  const chosen = talks.find((t) => t._id === talkId);

  const accepted = talks
    .filter((t) => t.status === 'accepted')
    .sort((a, b) => a.title.localeCompare(b.title));
  const free = freeSlots(slots, talks, chosen);
  const changed = !!chosen && slotId !== (chosen.slot || null);

  const save = async () => {
    if (!chosen) return;
    await move({ talkId: chosen._id, slotId }).unwrap();
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={talk ? 'Move this talk' : 'Fill this slot'}
    >
      <div className="space-y-4">
        {talk ? (
          <div>
            <div className="font-medium text-fg">{talk.title}</div>
            <div className="text-sm text-fg-muted">{talk.speaker_name}</div>
          </div>
        ) : (
          <Select
            label="Talk"
            value={talkId}
            onChange={setTalkId}
            options={accepted.map((t) => ({
              value: t._id,
              label: `${t.title} (${t.speaker_name})${t.slot ? ' · placed' : ''}`,
            }))}
          />
        )}
        <Select
          label="Time and room"
          value={slotId}
          onChange={setSlotId}
          options={free.map((s) => ({
            value: s._id,
            label: slotLabel(s, rooms),
          }))}
        />
        {chosen && changed && (
          <p className="text-sm text-fg-muted">
            {chosen.speaker_name.split(' ')[0]} gets an email with the new time
            and room.
          </p>
        )}
        {error && (
          <Alert kind="error">
            The talk could not be moved. Please try again.
          </Alert>
        )}
        <div className="flex justify-between gap-3">
          {talk?.slot ? (
            <Button
              variant="ghost"
              onClick={() =>
                void move({ talkId: talk._id, slotId: null }).then(onClose)
              }
            >
              Take out of the schedule
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-3">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              disabled={!changed || isLoading}
              onClick={() => void save()}
            >
              {isLoading ? 'Saving…' : talk?.slot ? 'Move' : 'Place'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
