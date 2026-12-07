import { t } from '../i18n.ts';
// Checkout, laid out like the storefront this shop was rebuilt from: numbered
// sections (your details, delivery, confirm) and the order summary on the
// right. The server prices the cart again, holds the stock and returns the
// receipt page's address; paying happens there.

import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.ts';
import { CartLines, Totals } from '../components/CartParts.tsx';
import { Icon } from '../components/Icon.tsx';
import { LockerPicker } from '../components/LockerPicker.tsx';
import {
  Breadcrumbs,
  Field,
  inputClass,
  Notice,
  Spinner,
} from '../components/ui.tsx';
import { courierCountries, deliveryOptions } from '../domain/delivery.ts';
import { money } from '../domain/format.ts';
import { calculateQuote, SHIPPING } from '../domain/pricing.ts';
import type { Carrier, DeliveryMethod } from '../domain/types.ts';
import { DEMO_CUSTOMER } from '../domain/demo.ts';
import { useStore } from '../store.tsx';

function Step({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-border-token pb-10">
      <h2 className="mb-6 flex items-center gap-4 text-2xl font-semibold text-ink">
        <span className="grid h-8 w-8 place-items-center rounded-full border border-border-token text-sm font-medium text-fg-muted">
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function Checkout() {
  const { catalog, cart, config, me, clearCart, reloadCatalog } = useStore();
  const navigate = useNavigate();
  const [option, setOption] = useState('omniva-locker');
  const [lockerId, setLockerId] = useState('');
  const [typed, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    country: 'LT',
    city: '',
    address: '',
    postalCode: '',
  });
  const [remindMe, setRemindMe] = useState(true);
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // One key per checkout: pressing twice (or a lost answer) finds the same order.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  // A signed-in customer's name and email fill in until they type something else.
  // The live demo asks for no real details: it shows and stores example ones.
  const form = config?.demo
    ? { ...DEMO_CUSTOMER }
    : {
        ...typed,
        firstName: typed.firstName || me.firstName || '',
        lastName: typed.lastName || me.lastName || '',
        email: typed.email || me.email || '',
      };
  const chosen = deliveryOptions.find((o) => o.id === option)!;
  const quote = useMemo(() => {
    if (!catalog) return null;
    const options = {
      delivery: chosen.method as DeliveryMethod,
      giftDeclined: cart.giftDeclined,
      allowShortStock: true,
    };
    try {
      return calculateQuote(catalog, cart.lines, {
        ...options,
        coupon: cart.coupon,
        recoveryCodeValid: true,
      });
    } catch {
      return calculateQuote(catalog, cart.lines, options);
    }
  }, [catalog, cart, chosen]);

  if (!catalog || !quote) return <Spinner />;
  if (!quote.lines.length)
    return (
      <div className="mx-auto max-w-xl px-5 py-24 text-center">
        <Icon name="bag" className="mx-auto h-10 w-10 text-accent" />
        <h1 className="mt-4 text-[32px] font-semibold text-ink">
          {t('Your cart is still empty')}
        </h1>
        <p className="mt-2 text-fg-muted">
          {t('Find the parts for your next project.')}
        </p>
        <Link
          to="/bundles"
          className="mt-6 inline-flex h-12 items-center gap-2 rounded-token bg-accent px-6 font-semibold text-white"
        >
          {t('Start with a bundle')} <Icon name="arrow" className="h-5 w-5" />
        </Link>
      </div>
    );
  const set =
    (k: keyof typeof typed) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      config?.demo ? undefined : setForm({ ...typed, [k]: e.target.value });
  const ready = chosen.method !== 'locker' || !!lockerId;

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const answer = await api<{ token: string }>('/api/checkout', {
        idempotencyKey,
        lines: cart.lines,
        coupon: cart.coupon,
        giftDeclined: cart.giftDeclined,
        delivery: chosen.method,
        carrier: chosen.carrier as Carrier,
        lockerId,
        remindMe,
        acceptedTerms: terms,
        customer: form,
      });
      clearCart();
      void reloadCatalog();
      navigate(`/orders/${answer.token}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <Breadcrumbs items={[['Home', '/'], ['Cart', '/cart'], ['Checkout']]} />
      <h1 className="text-[34px] font-semibold text-ink sm:text-[44px]">
        {t('Let’s get your parts on their way.')}
      </h1>
      <form
        onSubmit={placeOrder}
        className="mt-10 grid gap-10 lg:grid-cols-[1fr_420px]"
      >
        <div className="space-y-10">
          <Step n={1} title={t('Your details')}>
            {config?.demo ? (
              <div className="mb-5">
                <Notice>
                  {t(
                    'Demo: example details are filled in for you. Nothing you type here is kept.',
                  )}
                </Notice>
              </div>
            ) : !me.signedIn ? (
              <p className="mb-5 text-sm text-fg-muted">
                {t('Have an account?')}{' '}
                <Link
                  to="/account?next=/checkout"
                  className="font-semibold text-ink underline"
                >
                  {t('Sign in')}
                </Link>{' '}
                {t(
                  'to keep this order in your history, or check out as a guest.',
                )}
              </p>
            ) : null}
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={t('First name')}>
                <input
                  required
                  className={inputClass}
                  value={form.firstName}
                  onChange={set('firstName')}
                  autoComplete="given-name"
                />
              </Field>
              <Field label={t('Last name')}>
                <input
                  required
                  className={inputClass}
                  value={form.lastName}
                  onChange={set('lastName')}
                  autoComplete="family-name"
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label={t('Email')}>
                  <input
                    required
                    type="email"
                    className={inputClass}
                    value={form.email}
                    onChange={set('email')}
                    autoComplete="email"
                  />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field
                  label={t('Phone')}
                  hint={t('The carrier texts the locker code to it')}
                >
                  <input
                    required
                    className={inputClass}
                    placeholder="+370"
                    value={form.phone}
                    onChange={set('phone')}
                    autoComplete="tel"
                  />
                </Field>
              </div>
            </div>
          </Step>

          <Step n={2} title={t('Delivery')}>
            <div className="grid gap-3 sm:grid-cols-2">
              {deliveryOptions.map((o) => (
                <label
                  key={o.id}
                  className={`flex cursor-pointer gap-3 rounded-token-lg border p-5 transition ${option === o.id ? 'border-ink bg-soft' : 'border-border-token hover:border-fg-subtle'}`}
                >
                  <input
                    type="radio"
                    name="delivery"
                    checked={option === o.id}
                    onChange={() => (setOption(o.id), setLockerId(''))}
                    className="mt-1 h-4 w-4 accent-[var(--admin-ink)]"
                  />
                  <span>
                    <span className="flex items-center gap-2 font-semibold text-ink">
                      <Icon
                        name={o.method === 'locker' ? 'locker' : 'truck'}
                        className="h-4 w-4"
                      />{' '}
                      {t(o.label)}
                    </span>
                    <span className="mt-1 block text-sm text-fg-muted">
                      {o.method === 'locker'
                        ? t('Pick up from a locker in Lithuania')
                        : t('To your door in the EU')}
                    </span>
                    <span className="mt-2 block font-semibold text-accent">
                      {quote.shipping === 0
                        ? t('Free')
                        : money(SHIPPING[o.method])}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            <div className="mt-6">
              {chosen.method === 'locker' ? (
                <LockerPicker
                  carrier={chosen.carrier as Carrier}
                  value={lockerId}
                  onChange={setLockerId}
                />
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label={t('Country')}>
                    <select
                      className={inputClass}
                      value={form.country}
                      onChange={set('country')}
                    >
                      {Object.entries(courierCountries).map(([code, name]) => (
                        <option key={code} value={code}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label={t('City')}>
                    <input
                      required
                      className={inputClass}
                      value={form.city}
                      onChange={set('city')}
                      autoComplete="address-level2"
                    />
                  </Field>
                  <Field label={t('Street and number')}>
                    <input
                      required
                      className={inputClass}
                      value={form.address}
                      onChange={set('address')}
                      autoComplete="street-address"
                    />
                  </Field>
                  <Field label={t('Postcode')}>
                    <input
                      required
                      className={inputClass}
                      value={form.postalCode}
                      onChange={set('postalCode')}
                      autoComplete="postal-code"
                    />
                  </Field>
                </div>
              )}
            </div>
            <p className="mt-4 text-xs text-fg-subtle">
              {t(
                'Booking the parcel with the carrier is simulated in this example shop.',
              )}
            </p>
          </Step>

          <Step n={3} title={t('Confirm')}>
            <div className="space-y-3 text-sm text-ink">
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={remindMe}
                  onChange={(e) => setRemindMe(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--admin-ink)]"
                />
                <span>
                  {t(
                    'If I do not finish paying, remind me by email (at most twice). The parts stay on hold for 72 hours.',
                  )}
                </span>
              </label>
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  required
                  checked={terms}
                  onChange={(e) => setTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--admin-ink)]"
                />
                <span>
                  {t(
                    'I accept the terms of sale and the 14-day right to return.',
                  )}
                </span>
              </label>
            </div>
          </Step>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-token-lg border border-border-token bg-soft p-6 sm:p-7">
            <h2 className="text-2xl font-semibold text-ink">
              {t('Your order')}
            </h2>
            <div className="mt-2">
              <CartLines compact readOnly />
            </div>
            <div className="mt-2 border-t border-border-token pt-4">
              <Totals quote={quote} shippingKnown />
            </div>
            {error ? (
              <div className="mt-4">
                <Notice tone="error">{error}</Notice>
              </div>
            ) : null}
            <button
              type="submit"
              disabled={busy || !ready}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-token bg-accent font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
            >
              {busy ? (
                t('Placing the order…')
              ) : (
                <>
                  {t('Place order ·')} {money(quote.total)}{' '}
                  <Icon name="arrow" className="h-5 w-5" />
                </>
              )}
            </button>
            {!ready ? (
              <p className="mt-2 text-center text-xs text-fg-subtle">
                {t('Choose a parcel locker first.')}
              </p>
            ) : null}
            <p className="mt-4 flex items-center justify-center gap-2 text-xs text-fg-subtle">
              <Icon name="shield" className="h-4 w-4" />{' '}
              {config?.demo
                ? t(
                    'Demo: no money moves. Placing the order marks it paid right away.',
                  )
                : t('You pay on the next page. Parts are held for 72 hours.')}
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
