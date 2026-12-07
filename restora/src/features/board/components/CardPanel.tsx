// Ray's view of one card, in a panel from the right: who does it (a mechanic
// or the AI), its state, the AI search and its offers, the photos.

import { useState } from 'react';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { Alert, Button, Select } from '@/components/ui';
import { useGetBoardConfigQuery } from '@/services/portalApi';
import type { Can } from '../hooks/useWho';
import {
  useAssignCardMutation,
  useFindOffersMutation,
  useUpdateCardMutation,
} from '../api/boardApi';
import { PERSON_STATES, STATE_LABEL } from '../text';
import type { Card, CardState, Mechanic, Offer, PartGroup } from '../types';
import { AiChip, StateBadge } from './bits';
import { Offers } from './Offers';
import { Photos } from './Photos';

const AI = 'ai';

export function CardPanel({
  card,
  group,
  mechanics,
  offers,
  ownerId,
  can,
  filesIntegrationId,
  onClose,
}: {
  card: Card | null;
  group?: PartGroup;
  mechanics: Mechanic[];
  offers: Offer[];
  ownerId: string;
  /** What the signed-in user may do (the live demo's viewer: nothing). */
  can: Can;
  filesIntegrationId: string | null;
  onClose: () => void;
}) {
  const [assign, assigning] = useAssignCardMutation();
  const [update, updating] = useUpdateCardMutation();
  const [findOffers, starting] = useFindOffersMutation();
  const demo = useGetBoardConfigQuery().data?.demo;
  // the panel is keyed by the card (BoardPage), so this starts fresh per card
  const [part, setPart] = useState(card?.part_name ?? '');
  const [error, setError] = useState<string | null>(null);

  if (!card) return null;
  const ai = card.assignee_kind === 'ai';

  const run = async (call: () => Promise<unknown>) => {
    setError(null);
    try {
      await call();
    } catch (e) {
      setError((e as { message?: string }).message ?? 'That did not work.');
    }
  };

  const who = ai ? AI : (card.assignee ?? '');
  const whoOptions = [
    ...mechanics.map((m) => ({ value: m.id, label: m.name })),
    { value: AI, label: '✦ AI: find this part online' },
  ];

  return (
    <Dialog open onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/30" aria-hidden="true" />
      <div className="fixed inset-y-0 right-0 flex w-full max-w-lg">
        <DialogPanel
          className="flex w-full flex-col overflow-y-auto bg-surface shadow-xl"
          data-testid="card-panel"
        >
          <div className="border-b border-border-token px-6 py-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-medium uppercase tracking-wide text-fg-subtle">
                  {group?.name}
                </div>
                <DialogTitle className="mt-1 text-lg font-semibold text-fg">
                  {card.title}
                </DialogTitle>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-2xl leading-none text-fg-subtle hover:text-fg"
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className="mt-3 flex items-center gap-2">
              {ai && <AiChip />}
              <StateBadge state={card.status} />
            </div>
            {card.details && (
              <p className="mt-3 text-sm text-fg-muted">{card.details}</p>
            )}
          </div>

          <div className="space-y-6 px-6 py-5">
            {error && <Alert kind="error">{error}</Alert>}

            {!can.edit && (
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="font-medium text-fg">Who does it</dt>
                  <dd className="mt-1 text-fg-muted">
                    {whoOptions.find((o) => o.value === who)?.label ??
                      'Nobody yet'}
                  </dd>
                </div>
              </dl>
            )}
            {can.edit && (
              <section className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Who does it"
                  value={who || null}
                  placeholder="Nobody yet"
                  options={whoOptions}
                  onChange={(v) =>
                    void run(() =>
                      assign({
                        card,
                        ownerId,
                        to:
                          v === AI
                            ? { kind: 'ai' }
                            : { kind: 'person', userId: v },
                      }).unwrap(),
                    )
                  }
                />
                {!ai && (
                  <Select<CardState>
                    label="State"
                    value={card.status}
                    options={PERSON_STATES.map((s) => ({
                      value: s,
                      label: STATE_LABEL[s],
                    }))}
                    onChange={(s) =>
                      void run(() =>
                        update({
                          id: card._id,
                          update: { status: s },
                        }).unwrap(),
                      )
                    }
                  />
                )}
              </section>
            )}
            {assigning.isLoading && (
              <p className="text-xs text-fg-subtle">Saving…</p>
            )}

            {ai && (
              <section>
                <h3 className="text-sm font-semibold text-fg">
                  Find this part
                </h3>
                <p className="mt-1 text-xs text-fg-muted">
                  The AI searches the web for shops that sell it for this car,
                  compares the offers and puts the three best on the card. You
                  decide what to buy.
                </p>
                {can.edit && (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input
                      value={part}
                      onChange={(e) => setPart(e.target.value)}
                      placeholder="front grille"
                      aria-label="Part to find"
                      className="min-w-0 flex-1 rounded-token border border-border-token bg-surface px-3 py-2 text-sm text-fg shadow-sm focus:border-brand focus:outline-none"
                    />
                    <Button
                      disabled={
                        card.status === 'searching' || starting.isLoading
                      }
                      onClick={() =>
                        void run(() =>
                          findOffers({ card, partName: part }).unwrap(),
                        )
                      }
                    >
                      {card.status === 'searching'
                        ? 'Searching…'
                        : card.status === 'offers_ready' ||
                            card.status === 'search_failed'
                          ? 'Search again'
                          : 'Find offers'}
                    </Button>
                  </div>
                )}
                {can.edit && demo?.on && (
                  <p className="mt-2 text-xs text-fg-subtle">
                    Live demo: up to {demo.aiStepsPerDay} AI searches a day for
                    all visitors together. Each one searches the web live and
                    asks the AI model once.
                  </p>
                )}
                {card.status === 'search_failed' && (
                  <p className="mt-2 text-sm text-error-fg">
                    The search did not finish
                    {card.ai_error ? `: ${card.ai_error}` : '.'}
                  </p>
                )}
                <div className="mt-4">
                  <Offers card={card} offers={offers} canChoose={can.edit} />
                </div>
                {can.edit && card.status === 'offers_ready' && (
                  <div className="mt-4">
                    <Button
                      variant="secondary"
                      disabled={!card.chosen_offer || updating.isLoading}
                      onClick={() =>
                        void run(() =>
                          update({
                            id: card._id,
                            update: { status: 'done' },
                          }).unwrap(),
                        )
                      }
                    >
                      Bought: mark done
                    </Button>
                  </div>
                )}
              </section>
            )}

            <section>
              <h3 className="mb-2 text-sm font-semibold text-fg">Photos</h3>
              <Photos
                card={card}
                filesIntegrationId={filesIntegrationId}
                userId={ownerId}
                canAdd={can.upload && !ai}
              />
            </section>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
