// The offers the AI put on a card, and Ray's choice. Only offers whose link the
// web search really returned are shown (rules/board.ts: checkedOffers). The
// app never buys: "Choose" only marks Ray's pick; he buys on the shop's page.

import { Button } from '@/components/ui';
import { useChooseOfferMutation } from '../api/boardApi';
import { checkedOffers, hostOf, priceSeen } from '../rules/board';
import { CONDITION_LABEL, money } from '../text';
import type { Card, Offer } from '../types';

export function Offers({
  card,
  offers,
  canChoose,
}: {
  card: Card;
  offers: Offer[];
  canChoose: boolean;
}) {
  const [choose, choosing] = useChooseOfferMutation();
  const shown = checkedOffers(
    offers.filter((o) => o.card === card._id),
    card.search_results,
  );
  const hidden =
    offers.filter((o) => o.card === card._id).length - shown.length;

  if (shown.length === 0) {
    return (
      <p className="text-sm text-fg-subtle">
        {card.status === 'offers_ready'
          ? 'The search found no shop with a price for this part.'
          : 'No offers yet.'}
      </p>
    );
  }

  return (
    <div className="space-y-3" data-testid="offers">
      {card.ai_summary && (
        <p className="rounded-token bg-info-bg px-3 py-2 text-sm text-info-fg">
          {card.ai_summary}
        </p>
      )}
      {shown.map((o) => {
        const chosen = card.chosen_offer === o._id;
        return (
          <div
            key={o._id}
            data-testid="offer"
            className={[
              'rounded-token border p-3',
              chosen ? 'border-brand ring-1 ring-brand' : 'border-border-token',
            ].join(' ')}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">
                  #{o.rank} · {o.shop}
                </div>
                <a
                  href={o.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-0.5 block text-sm font-medium text-accent underline-offset-2 hover:underline"
                >
                  {o.product_title || hostOf(o.url)}
                </a>
                <div className="mt-0.5 truncate text-xs text-fg-subtle">
                  {hostOf(o.url)}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-base font-semibold text-fg">
                  {priceSeen(o, card.search_results) ? (
                    o.price_text || money(o.price?.value, o.price?.currency)
                  ) : (
                    <span className="text-sm font-normal text-fg-muted">
                      Price on the shop's page
                    </span>
                  )}
                </div>
                {o.condition && (
                  <div className="text-xs text-fg-muted">
                    {CONDITION_LABEL[o.condition]}
                  </div>
                )}
              </div>
            </div>
            {o.why && <p className="mt-2 text-sm text-fg-muted">{o.why}</p>}
            {canChoose && (
              <div className="mt-2">
                {chosen ? (
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-brand">
                      ✓ Ray's choice
                    </span>
                    <button
                      type="button"
                      className="text-xs text-fg-subtle underline"
                      onClick={() =>
                        void choose({ cardId: card._id, offerId: null })
                      }
                    >
                      Undo
                    </button>
                  </div>
                ) : (
                  <Button
                    variant="secondary"
                    disabled={choosing.isLoading}
                    onClick={() =>
                      void choose({ cardId: card._id, offerId: o._id })
                    }
                  >
                    Choose this one
                  </Button>
                )}
              </div>
            )}
          </div>
        );
      })}
      <p className="text-xs text-fg-subtle">
        Found by a web search and compared by AI. Prices as the shops showed
        them; check the shop's page before you buy. Restora never buys or pays.
        {hidden > 0 &&
          ` ${hidden} offer${hidden === 1 ? ' was' : 's were'} left out: the link was not in the search results.`}
      </p>
    </div>
  );
}
