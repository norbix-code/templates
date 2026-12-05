import { t } from '../i18n.ts';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FreeDeliveryBar } from '../components/CartDrawer.tsx';
import { CartLines, Totals } from '../components/CartParts.tsx';
import { Icon } from '../components/Icon.tsx';
import { Breadcrumbs, Button, inputClass, Notice } from '../components/ui.tsx';
import { money } from '../domain/format.ts';
import { useStore } from '../store.tsx';

export function CartPage() {
  const { quote, cart, setCart, quoteError, catalog } = useStore();
  const [code, setCode] = useState(cart.coupon);
  const multiBuy = catalog?.promotions.find((p) => p.kind === 'multi-buy');
  const gift = catalog?.promotions.find((p) => p.kind === 'gift');
  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <Breadcrumbs items={[['Home', '/'], ['Cart']]} />
      <h1 className="text-[34px] font-semibold text-ink sm:text-[40px]">
        {t('Your cart')}
      </h1>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_400px]">
        <div>
          {quote?.lines.length ? <FreeDeliveryBar /> : null}
          <div className="mt-2">
            <CartLines />
          </div>
        </div>
        <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-token-lg border border-border-token bg-soft p-6">
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setCart({ coupon: code.trim().toUpperCase() });
              }}
            >
              <input
                className={inputClass}
                placeholder={t('Discount code')}
                aria-label={t('Discount code')}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              <Button kind="secondary" type="submit" className="h-12">
                {t('Apply')}
              </Button>
            </form>
            {cart.coupon && quoteError ? (
              <div className="mt-3">
                <Notice tone="error">{quoteError}</Notice>
              </div>
            ) : null}
            {cart.coupon && !quoteError ? (
              <p className="mt-3 text-sm text-success-fg">
                {t('Code')} {cart.coupon} {t('applied.')}{' '}
                <button
                  className="underline"
                  onClick={() => (setCart({ coupon: '' }), setCode(''))}
                >
                  {t('Remove')}
                </button>
              </p>
            ) : null}
            <div className="mt-5 border-t border-border-token pt-4">
              <Totals />
            </div>
            <Link
              to="/checkout"
              className={`mt-5 flex h-12 items-center justify-between rounded-token bg-accent px-5 font-semibold text-white hover:bg-accent-hover ${quote?.lines.length ? '' : 'pointer-events-none opacity-50'}`}
            >
              <span>{t('Checkout')}</span>
              <span className="flex items-center gap-2">
                {money(quote?.total ?? 0)}{' '}
                <Icon name="arrow" className="h-5 w-5" />
              </span>
            </Link>
          </div>
          <div className="rounded-token-lg border border-border-token p-6 text-sm text-fg-muted">
            <p className="font-semibold text-ink">{t('Offers in your cart')}</p>
            <ul className="mt-3 space-y-2">
              {multiBuy ? (
                <li className="flex gap-2">
                  <Icon name="tag" className="h-4 w-4 shrink-0 text-accent" />{' '}
                  {multiBuy.minDistinct}{' '}
                  {t('different sensors, motor parts or accessories:')}{' '}
                  {multiBuy.percent}
                  {t('% off them')}
                </li>
              ) : null}
              {gift?.threshold ? (
                <li className="flex gap-2">
                  <Icon name="gift" className="h-4 w-4 shrink-0 text-accent" />{' '}
                  {t('Free jumper wires from')} {money(gift.threshold)}
                </li>
              ) : null}
              <li className="flex gap-2">
                <Icon name="box" className="h-4 w-4 shrink-0 text-accent" />{' '}
                {t('Bundles are already cheaper than their parts')}
              </li>
              <li className="flex gap-2">
                <Icon name="tag" className="h-4 w-4 shrink-0 text-accent" />{' '}
                {t('Code MAKER10: 10% off single items')}
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
