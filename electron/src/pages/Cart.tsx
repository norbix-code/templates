import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CartLines, Totals } from '../components/CartParts.tsx';
import { Button, Card, inputClass, Notice } from '../components/ui.tsx';
import { money } from '../domain/format.ts';
import { useStore } from '../store.tsx';

export function CartPage() {
  const { quote, cart, setCart, quoteError, catalog } = useStore();
  const [code, setCode] = useState(cart.coupon);
  const multiBuy = catalog?.promotions.find((p) => p.kind === 'multi-buy');
  const gift = catalog?.promotions.find((p) => p.kind === 'gift');
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Card className="p-5">
        <h1 className="mb-2 text-2xl font-bold">Your cart</h1>
        <CartLines />
      </Card>
      <div className="space-y-4">
        <Card className="space-y-4 p-5">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setCart({ coupon: code.trim().toUpperCase() });
            }}
          >
            <input
              className={inputClass}
              placeholder="Discount code"
              aria-label="Discount code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <Button kind="secondary" type="submit">
              Apply
            </Button>
          </form>
          {cart.coupon && quoteError ? (
            <Notice tone="error">{quoteError}</Notice>
          ) : null}
          {cart.coupon && !quoteError ? (
            <p className="text-sm text-success-fg">
              Code {cart.coupon} applied.{' '}
              <button
                className="underline"
                onClick={() => (setCart({ coupon: '' }), setCode(''))}
              >
                Remove
              </button>
            </p>
          ) : null}
          <Totals />
          <Link
            to="/checkout"
            className={`block rounded-token bg-brand py-3 text-center font-semibold text-brand-fg hover:bg-brand-hover ${quote?.lines.length ? '' : 'pointer-events-none opacity-50'}`}
          >
            Checkout
          </Link>
        </Card>
        <Card className="space-y-2 p-5 text-sm text-fg-muted">
          <p className="font-semibold text-fg">Offers</p>
          {multiBuy ? (
            <p>
              • {multiBuy.title}: {multiBuy.minDistinct} different sensors,
              motor parts or accessories → {multiBuy.percent}% off them.
            </p>
          ) : null}
          {gift?.threshold ? (
            <p>• Free jumper wires from {money(gift.threshold)}.</p>
          ) : null}
          <p>• Bundles are already cheaper than their parts.</p>
          <p>• Try the code MAKER10 for 10% off single items.</p>
        </Card>
      </div>
    </div>
  );
}
