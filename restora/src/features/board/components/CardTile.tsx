// One card as it sits in a column of the board.

import type { Card, Mechanic } from '../types';
import { aiLine } from '../text';
import { AiChip, PersonChip, StateBadge } from './bits';

export function CardTile({
  card,
  mechanics,
  offers,
  onOpen,
}: {
  card: Card;
  mechanics: Mechanic[];
  /** How many checked offers the card has. */
  offers: number;
  onOpen: () => void;
}) {
  const person = mechanics.find((m) => m.id === card.assignee);
  const ai = card.assignee_kind === 'ai';
  return (
    <button
      type="button"
      onClick={onOpen}
      data-testid="card-tile"
      className={[
        'w-full rounded-token border bg-surface p-3 text-left shadow-sm transition hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand',
        ai ? 'border-accent/30' : 'border-border-token',
        card.status === 'done' ? 'opacity-70' : '',
      ].join(' ')}
    >
      <div className="text-sm font-medium leading-snug text-fg">
        {card.title}
      </div>
      {ai && <div className="mt-1 text-xs text-fg-muted">{aiLine(card)}</div>}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        {ai ? (
          <AiChip />
        ) : person ? (
          <PersonChip name={person.name} />
        ) : (
          <span className="text-xs text-fg-subtle">Nobody yet</span>
        )}
        <StateBadge state={card.status} />
      </div>
      {((card.photos?.length ?? 0) > 0 || offers > 0) && (
        <div className="mt-2 flex gap-3 text-xs text-fg-subtle">
          {(card.photos?.length ?? 0) > 0 && (
            <span>
              📷 {card.photos!.length} photo
              {card.photos!.length === 1 ? '' : 's'}
            </span>
          )}
          {offers > 0 && (
            <span>
              🏷 {offers} offer{offers === 1 ? '' : 's'}
            </span>
          )}
        </div>
      )}
    </button>
  );
}
