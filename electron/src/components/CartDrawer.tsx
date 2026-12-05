import { t } from '../i18n.ts';
// The cart, sliding in from the right: lines, the free-delivery bar, totals.

import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { Link } from 'react-router-dom';
import { money } from '../domain/format.ts';
import { SHIPPING } from '../domain/pricing.ts';
import { useStore } from '../store.tsx';
import { CartLines, Totals } from './CartParts.tsx';
import { Icon } from './Icon.tsx';

export function FreeDeliveryBar() {
  const { quote } = useStore();
  if (!quote?.lines.length) return null;
  const done = quote.freeShippingRemaining <= 0;
  const share = Math.min(
    100,
    ((SHIPPING.freeFrom - quote.freeShippingRemaining) / SHIPPING.freeFrom) *
      100,
  );
  return (
    <div className="rounded-token bg-tint px-4 py-3">
      <p className="flex items-center gap-2 text-sm text-ink">
        <Icon name="truck" className="h-4 w-4 text-brand" />
        {done ? (
          <strong>{t('Free delivery to your door or locker.')}</strong>
        ) : (
          <span>
            <strong>{money(quote.freeShippingRemaining)}</strong>{' '}
            {t('more for free delivery')}
          </span>
        )}
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
        <div
          className="h-full rounded-full bg-brand transition-all"
          style={{ width: `${share}%` }}
        />
      </div>
    </div>
  );
}

export function CartDrawer() {
  const { cartOpen, setCartOpen, quote } = useStore();
  return (
    <Dialog open={cartOpen} onClose={setCartOpen} className="relative z-50">
      <div className="fixed inset-0 bg-ink/40" aria-hidden="true" />
      <div className="fixed inset-y-0 right-0 flex w-full max-w-[440px]">
        <DialogPanel className="flex w-full flex-col bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-border-token px-6 py-5">
            <DialogTitle className="font-display text-xl font-semibold text-ink">
              {t('Your cart')}
            </DialogTitle>
            <button
              onClick={() => setCartOpen(false)}
              aria-label={t('Close the cart')}
              className="text-fg-muted hover:text-ink"
            >
              <Icon name="close" />
            </button>
          </div>
          <div className="flex-1 overflow-auto px-6 py-4">
            {quote?.lines.length ? (
              <div className="mb-3">
                <FreeDeliveryBar />
              </div>
            ) : null}
            <CartLines compact />
          </div>
          {quote?.lines.length ? (
            <div className="border-t border-border-token bg-soft px-6 py-5">
              <Totals />
              <Link
                to="/checkout"
                onClick={() => setCartOpen(false)}
                className="mt-4 flex h-12 items-center justify-between rounded-token bg-accent px-5 font-semibold text-white hover:bg-accent-hover"
              >
                <span className="flex items-center gap-2">
                  <Icon name="bag" className="h-5 w-5" /> {t('Checkout')}
                </span>
                <span>{money(quote.total)}</span>
              </Link>
              <Link
                to="/cart"
                onClick={() => setCartOpen(false)}
                className="mt-3 block text-center text-sm font-medium text-ink underline-offset-4 hover:underline"
              >
                {t('View cart and discount codes')}
              </Link>
            </div>
          ) : null}
        </DialogPanel>
      </div>
    </Dialog>
  );
}
