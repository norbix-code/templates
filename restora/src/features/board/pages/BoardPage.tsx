// Ray's board: the car, the counters, one column per part group, every job a
// card. A click opens the card.

import { useMemo, useState } from 'react';
import { Alert, Spinner } from '@/components/ui';
import {
  useBoard,
  useFilesIntegration,
  useMechanics,
} from '../hooks/useBoardData';
import {
  checkedOffers,
  countCards,
  percentDone,
  toColumns,
} from '../rules/board';
import { day } from '../text';
import type { Card } from '../types';
import { CardPanel } from '../components/CardPanel';
import type { Can } from '../hooks/useWho';
import { CardTile } from '../components/CardTile';
import { initialsOf } from '../components/bits';

type Filter = 'all' | 'ai' | string;

export function BoardPage({ ownerId, can }: { ownerId: string; can: Can }) {
  const board = useBoard();
  const mechanics = useMechanics();
  const filesIntegrationId = useFilesIntegration();
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  const data = board.data;
  const cards = useMemo(() => data?.cards ?? [], [data]);
  const shownCards = useMemo(
    () =>
      cards.filter((c) =>
        filter === 'all'
          ? true
          : filter === 'ai'
            ? c.assignee_kind === 'ai'
            : c.assignee === filter,
      ),
    [cards, filter],
  );

  if (board.isLoading) return <Spinner label="Loading the board…" />;
  if (board.isError)
    return (
      <Alert kind="error">
        The board could not be loaded. Please reload the page.
      </Alert>
    );
  if (!data?.car)
    return (
      <Alert>
        No car on the board yet. Ask your AI tool to write the plan into the
        project (see the README: "Write the plan").
      </Alert>
    );

  const counts = countCards(cards);
  const columns = toColumns(data.groups, shownCards);
  const open = cards.find((c) => c._id === openId) ?? null;
  const offersOf = (c: Card) =>
    checkedOffers(
      data.offers.filter((o) => o.card === c._id),
      c.search_results,
    ).length;

  const stat = (label: string, value: number, tone: string) => (
    <div className="rounded-token-lg border border-border-token bg-surface px-4 py-3">
      <div className={`text-2xl font-semibold ${tone}`}>{value}</div>
      <div className="text-xs text-fg-muted">{label}</div>
    </div>
  );

  const chip = (value: Filter, label: string) => (
    <button
      key={value}
      type="button"
      onClick={() => setFilter(value)}
      className={[
        'rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset',
        filter === value
          ? 'bg-brand text-brand-fg ring-brand'
          : 'bg-surface text-fg-muted ring-border-token hover:bg-app',
      ].join(' ')}
    >
      {label}
    </button>
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-fg" data-testid="car-name">
            {data.car.name}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-fg-muted">
            {[data.car.body, data.car.colour].filter(Boolean).join(' · ')}
            {data.car.arrived_on
              ? ` · in since ${day(data.car.arrived_on)}`
              : ''}
          </p>
        </div>
        <div className="w-full max-w-xs">
          <div className="flex justify-between text-xs text-fg-muted">
            <span>Whole car</span>
            <span>{percentDone(cards)}% done</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-border-token">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand to-accent"
              style={{ width: `${percentDone(cards)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {stat('Done', counts.done, 'text-emerald-700')}
        {stat('In progress', counts.inProgress, 'text-amber-700')}
        {stat('Waiting for a part', counts.waitingForPart, 'text-orange-700')}
        {stat('AI searching', counts.searching, 'text-indigo-700')}
        {stat('Offers to decide', counts.offersReady, 'text-sky-700')}
        {stat('To do', counts.todo, 'text-fg')}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {chip('all', `Everyone (${cards.length})`)}
        {mechanics.map((m) =>
          chip(
            m.id,
            `${initialsOf(m.name)} ${m.name.split(' ')[0]} (${cards.filter((c) => c.assignee === m.id && c.status !== 'done').length})`,
          ),
        )}
        {chip(
          'ai',
          `✦ AI (${cards.filter((c) => c.assignee_kind === 'ai').length})`,
        )}
      </div>

      <div className="-mx-4 mt-5 overflow-x-auto px-4 pb-4 md:-mx-8 md:px-8">
        <div className="flex gap-4" data-testid="board">
          {columns.map((col) => (
            <section
              key={col.group._id}
              className="w-72 shrink-0 rounded-token-lg bg-slate-100/80 p-3"
              data-testid="column"
            >
              <header className="mb-3 flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold text-fg">
                  {col.group.name}
                </h2>
                <span className="text-xs text-fg-subtle">
                  {col.cards.filter((c) => c.status === 'done').length}/
                  {col.cards.length}
                </span>
              </header>
              <div className="space-y-2">
                {col.cards.map((c) => (
                  <CardTile
                    key={c._id}
                    card={c}
                    mechanics={mechanics}
                    offers={offersOf(c)}
                    onOpen={() => setOpenId(c._id)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      <CardPanel
        key={open?._id ?? 'none'}
        card={open}
        group={data.groups.find((g) => g._id === open?.part_group)}
        mechanics={mechanics}
        offers={data.offers}
        ownerId={ownerId}
        can={can}
        filesIntegrationId={filesIntegrationId}
        onClose={() => setOpenId(null)}
      />
    </div>
  );
}
