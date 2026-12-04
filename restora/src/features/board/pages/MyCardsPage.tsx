// A mechanic's page, made for a phone: only their own cards (Norbix returns
// nothing else), grouped by part group. They move a card along and add photos.

import { useState } from 'react';
import { Alert, Spinner } from '@/components/ui';
import { useUpdateCardMutation } from '../api/boardApi';
import { useFilesIntegration, useMyBoard } from '../hooks/useBoardData';
import { toColumns } from '../rules/board';
import { PERSON_STATES, STATE_LABEL } from '../text';
import type { Card } from '../types';
import { StateBadge } from '../components/bits';
import { Photos } from '../components/Photos';

function MyCard({
  card,
  userId,
  filesIntegrationId,
}: {
  card: Card;
  userId: string;
  filesIntegrationId: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [update, updating] = useUpdateCardMutation();
  const [error, setError] = useState<string | null>(null);

  const move = async (status: Card['status']) => {
    setError(null);
    try {
      await update({ id: card._id, update: { status } }).unwrap();
    } catch (e) {
      setError((e as { message?: string }).message ?? 'Not saved.');
    }
  };

  return (
    <div
      className="rounded-token-lg border border-border-token bg-surface shadow-sm"
      data-testid="my-card"
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-start justify-between gap-3 p-4 text-left"
      >
        <span className="text-sm font-medium text-fg">{card.title}</span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <StateBadge state={card.status} />
          {(card.photos?.length ?? 0) > 0 && (
            <span className="text-xs text-fg-subtle">
              📷 {card.photos!.length}
            </span>
          )}
        </span>
      </button>
      {open && (
        <div className="space-y-4 border-t border-border-token px-4 pb-4 pt-3">
          {card.details && (
            <p className="text-sm text-fg-muted">{card.details}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {PERSON_STATES.filter((s) => s !== card.status).map((s) => (
              <button
                key={s}
                type="button"
                disabled={updating.isLoading}
                onClick={() => void move(s)}
                className={[
                  'rounded-token px-3 py-2 text-sm font-medium ring-1 ring-inset disabled:opacity-50',
                  s === 'done'
                    ? 'bg-brand text-brand-fg ring-brand'
                    : 'bg-surface text-fg ring-border-token hover:bg-app',
                ].join(' ')}
              >
                {s === 'done' ? '✓ Mark done' : STATE_LABEL[s]}
              </button>
            ))}
          </div>
          {error && <p className="text-sm text-error-fg">{error}</p>}
          <Photos
            card={card}
            filesIntegrationId={filesIntegrationId}
            userId={userId}
            canAdd
          />
        </div>
      )}
    </div>
  );
}

export function MyCardsPage({
  firstName,
  userId,
}: {
  firstName: string;
  userId: string;
}) {
  const board = useMyBoard();
  const filesIntegrationId = useFilesIntegration();

  if (board.isLoading) return <Spinner label="Loading your cards…" />;
  if (board.isError)
    return (
      <Alert kind="error">
        Your cards could not be loaded. Please reload the page.
      </Alert>
    );

  const cards = board.data?.cards ?? [];
  const open = cards.filter((c) => c.status !== 'done');
  const columns = toColumns(board.data?.groups ?? [], cards).filter(
    (c) => c.cards.length > 0,
  );

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-semibold text-fg">Hi {firstName}</h1>
      <p className="mt-1 text-sm text-fg-muted">
        {board.data?.car?.name ? `${board.data.car.name}. ` : ''}
        {open.length === 0
          ? 'Nothing open on your cards.'
          : `${open.length} open card${open.length === 1 ? '' : 's'} for you. Add a photo when a job is done.`}
      </p>
      <div className="mt-6 space-y-6">
        {columns.map((col) => (
          <section key={col.group._id}>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle">
              {col.group.name}
            </h2>
            <div className="space-y-2">
              {col.cards.map((c) => (
                <MyCard
                  key={c._id}
                  card={c}
                  userId={userId}
                  filesIntegrationId={filesIntegrationId}
                />
              ))}
            </div>
          </section>
        ))}
        {cards.length === 0 && <Alert>No cards for you yet.</Alert>}
      </div>
    </div>
  );
}
