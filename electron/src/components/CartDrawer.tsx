// The cart, sliding in from the right (Headless UI dialog).

import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { Link } from 'react-router-dom';
import { money } from '../domain/format.ts';
import { useStore } from '../store.tsx';
import { CartLines, Totals } from './CartParts.tsx';

export function CartDrawer() {
  const { cartOpen, setCartOpen, quote } = useStore();
  return (
    <Dialog open={cartOpen} onClose={setCartOpen} className="relative z-50">
      <div className="fixed inset-0 bg-slate-900/30" aria-hidden="true" />
      <div className="fixed inset-y-0 right-0 flex w-full max-w-md">
        <DialogPanel className="flex w-full flex-col bg-surface shadow-xl">
          <div className="flex items-center justify-between border-b border-border-token px-5 py-4">
            <DialogTitle className="text-lg font-bold">Your cart</DialogTitle>
            <button
              onClick={() => setCartOpen(false)}
              className="text-sm text-fg-muted hover:text-fg"
            >
              Close
            </button>
          </div>
          <div className="flex-1 overflow-auto px-5 py-4">
            <CartLines compact />
          </div>
          {quote?.lines.length ? (
            <div className="border-t border-border-token px-5 py-4">
              {quote.freeShippingRemaining > 0 ? (
                <p className="mb-3 text-sm text-fg-muted">
                  {money(quote.freeShippingRemaining)} more for free delivery.
                </p>
              ) : (
                <p className="mb-3 text-sm font-medium text-success-fg">
                  Free delivery.
                </p>
              )}
              <Totals />
              <Link
                to="/checkout"
                onClick={() => setCartOpen(false)}
                className="mt-4 block rounded-token bg-brand py-3 text-center font-semibold text-brand-fg hover:bg-brand-hover"
              >
                Checkout
              </Link>
              <Link
                to="/cart"
                onClick={() => setCartOpen(false)}
                className="mt-2 block text-center text-sm text-brand"
              >
                View cart and codes
              </Link>
            </div>
          ) : null}
        </DialogPanel>
      </div>
    </Dialog>
  );
}
