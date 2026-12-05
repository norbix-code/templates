import { t } from '../i18n.ts';
// The cart lines and the totals, shared by the drawer, the cart page and checkout.

import { money } from '../domain/format.ts';
import type { Quote } from '../domain/types.ts';
import { lineKey, useStore } from '../store.tsx';
import { QuantityInput } from './ui.tsx';

export function CartLines({
  compact = false,
  readOnly = false,
}: {
  compact?: boolean;
  readOnly?: boolean;
}) {
  const { quote, setQuantity, catalog, cart, setCart } = useStore();
  if (!quote?.lines.length)
    return (
      <p className="py-10 text-center text-sm text-fg-subtle">
        {t('Your cart is empty.')}
      </p>
    );
  const image = (sku?: string, bundle?: string) =>
    bundle
      ? catalog?.bundles.find((b) => b.slug === bundle)?.image
      : catalog?.products.find((p) => p.variants.some((v) => v.sku === sku))
          ?.image;
  return (
    <ul className="divide-y divide-border-token">
      {quote.lines.map((line) => (
        <li key={line.key} className="flex gap-4 py-4">
          <img
            src={image(line.sku, line.bundle)}
            alt=""
            className={`${compact ? 'h-16 w-16' : 'h-24 w-24'} shrink-0 rounded-token bg-tint object-contain p-1`}
          />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-medium leading-snug text-ink">
              {line.title}
            </p>
            <p className="text-xs text-fg-subtle">{line.variantTitle}</p>
            {line.type === 'gift' ? (
              !readOnly && (
                <button
                  className="mt-1 text-xs text-fg-subtle underline"
                  onClick={() => setCart({ giftDeclined: true })}
                >
                  {t('No gift, thanks')}
                </button>
              )
            ) : readOnly ? (
              <p className="mt-1 text-xs text-fg-muted">× {line.quantity}</p>
            ) : (
              <div className="mt-2">
                <QuantityInput
                  small
                  value={line.quantity}
                  onChange={(n) =>
                    setQuantity(
                      lineKey({
                        sku: line.sku,
                        bundle: line.bundle,
                        quantity: 1,
                      }),
                      n,
                    )
                  }
                />
              </div>
            )}
          </div>
          <div className="text-right text-sm">
            <p className="font-semibold">
              {line.lineTotal
                ? money(line.lineTotal - line.discount)
                : t('Free')}
            </p>
            {line.discount ? (
              <p className="text-xs text-fg-subtle line-through">
                {money(line.lineTotal)}
              </p>
            ) : null}
            {line.listValue && line.listValue > line.lineTotal ? (
              <p className="text-xs text-accent">
                {t('worth')} {money(line.listValue)}
              </p>
            ) : null}
          </div>
        </li>
      ))}
      {cart.giftDeclined && !readOnly ? (
        <li className="py-2 text-xs text-fg-subtle">
          <button
            className="underline"
            onClick={() => setCart({ giftDeclined: false })}
          >
            {t('I want the free gift after all')}
          </button>
        </li>
      ) : null}
    </ul>
  );
}

export function Totals({
  shippingKnown = false,
  quote: given,
}: {
  shippingKnown?: boolean;
  quote?: Quote | null;
}) {
  const store = useStore();
  const quote = given ?? store.quote;
  if (!quote) return null;
  return (
    <dl className="space-y-1 text-sm">
      <div className="flex justify-between">
        <dt className="text-fg-muted">{t('Items')}</dt>
        <dd>{money(quote.subtotal)}</dd>
      </div>
      {quote.discount ? (
        <div className="flex justify-between text-success-fg">
          <dt>{quote.discountLabel}</dt>
          <dd>−{money(quote.discount)}</dd>
        </div>
      ) : null}
      <div className="flex justify-between">
        <dt className="text-fg-muted">{t('Delivery')}</dt>
        <dd>
          {quote.shipping
            ? shippingKnown
              ? money(quote.shipping)
              : t('from {amount}', { amount: money(quote.shipping) })
            : t('Free')}
        </dd>
      </div>
      <div className="flex justify-between border-t border-border-token pt-3 font-display text-lg font-semibold text-ink">
        <dt>{t('Total')}</dt>
        <dd>{money(quote.total)}</dd>
      </div>
    </dl>
  );
}
