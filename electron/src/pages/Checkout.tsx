// Checkout: contact, delivery (DPD / Omniva parcel locker or courier), place
// the order. The server prices it again, holds the stock and returns the
// receipt page's address; paying happens there.

import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.ts';
import { CartLines, Totals } from '../components/CartParts.tsx';
import { LockerPicker } from '../components/LockerPicker.tsx';
import {
  Button,
  Card,
  Field,
  inputClass,
  Notice,
  Spinner,
} from '../components/ui.tsx';
import { courierCountries, deliveryOptions } from '../domain/delivery.ts';
import { calculateQuote } from '../domain/pricing.ts';
import type { Carrier, DeliveryMethod } from '../domain/types.ts';
import { useStore } from '../store.tsx';

export function Checkout() {
  const { catalog, cart, me, clearCart, reloadCatalog } = useStore();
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
  const form = {
    ...typed,
    firstName: typed.firstName || me.firstName || '',
    lastName: typed.lastName || me.lastName || '',
    email: typed.email || me.email || '',
  };
  const chosen = deliveryOptions.find((o) => o.id === option)!;
  const quote = useMemo(() => {
    if (!catalog) return null;
    try {
      return calculateQuote(catalog, cart.lines, {
        delivery: chosen.method as DeliveryMethod,
        coupon: cart.coupon,
        giftDeclined: cart.giftDeclined,
        allowShortStock: true,
        recoveryCodeValid: true,
      });
    } catch {
      return calculateQuote(catalog, cart.lines, {
        delivery: chosen.method as DeliveryMethod,
        giftDeclined: cart.giftDeclined,
        allowShortStock: true,
      });
    }
  }, [catalog, cart, chosen]);

  if (!catalog || !quote) return <Spinner />;
  if (!quote.lines.length)
    return (
      <p className="py-20 text-center text-fg-muted">
        Your cart is empty.{' '}
        <Link to="/bundles" className="text-brand underline">
          Start with a bundle
        </Link>
        .
      </p>
    );
  const set =
    (k: keyof typeof typed) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm({ ...typed, [k]: e.target.value });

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
    <form onSubmit={placeOrder} className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Checkout</h1>
        {!me.signedIn ? (
          <Notice>
            Have an account?{' '}
            <Link
              to="/account?next=/checkout"
              className="font-semibold underline"
            >
              Sign in
            </Link>{' '}
            to see this order in your history. Or check out as a guest.
          </Notice>
        ) : null}
        <Card className="space-y-4 p-5">
          <h2 className="text-lg font-semibold">Your details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name">
              <input
                required
                className={inputClass}
                value={form.firstName}
                onChange={set('firstName')}
                autoComplete="given-name"
              />
            </Field>
            <Field label="Last name">
              <input
                required
                className={inputClass}
                value={form.lastName}
                onChange={set('lastName')}
                autoComplete="family-name"
              />
            </Field>
            <Field label="Email">
              <input
                required
                type="email"
                className={inputClass}
                value={form.email}
                onChange={set('email')}
                autoComplete="email"
              />
            </Field>
            <Field label="Phone" hint="For the parcel locker code">
              <input
                required
                className={inputClass}
                value={form.phone}
                onChange={set('phone')}
                autoComplete="tel"
              />
            </Field>
          </div>
        </Card>
        <Card className="space-y-4 p-5">
          <h2 className="text-lg font-semibold">Delivery</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {deliveryOptions.map((o) => (
              <label
                key={o.id}
                className={`flex cursor-pointer items-center justify-between rounded-token px-4 py-3 text-sm ring-1 ring-inset ${option === o.id ? 'bg-blue-50 ring-brand' : 'ring-border-token'}`}
              >
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="delivery"
                    checked={option === o.id}
                    onChange={() => (setOption(o.id), setLockerId(''))}
                  />
                  {o.label}
                </span>
                <span className="text-fg-muted">
                  {o.method === 'locker' ? '€2.99' : '€4.99'}
                </span>
              </label>
            ))}
          </div>
          {chosen.method === 'locker' ? (
            <LockerPicker
              carrier={chosen.carrier as Carrier}
              value={lockerId}
              onChange={setLockerId}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Country">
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
              <Field label="City">
                <input
                  required
                  className={inputClass}
                  value={form.city}
                  onChange={set('city')}
                  autoComplete="address-level2"
                />
              </Field>
              <Field label="Street and number">
                <input
                  required
                  className={inputClass}
                  value={form.address}
                  onChange={set('address')}
                  autoComplete="street-address"
                />
              </Field>
              <Field label="Postcode">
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
          <p className="text-xs text-fg-subtle">
            Parcel booking with the carrier is simulated in this example shop.
          </p>
        </Card>
        <Card className="space-y-3 p-5 text-sm">
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={remindMe}
              onChange={(e) => setRemindMe(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              If I do not finish paying, remind me by email (at most twice). The
              parts stay on hold for 72 hours.
            </span>
          </label>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              required
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              I accept the terms of sale and the 14-day right to return.
            </span>
          </label>
        </Card>
      </div>
      <div className="lg:pt-14">
        <Card className="space-y-4 p-5 lg:sticky lg:top-36">
          <h2 className="text-lg font-semibold">Order</h2>
          <CartLines compact readOnly />
          <Totals quote={quote} shippingKnown />
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button
            type="submit"
            className="w-full py-3"
            disabled={busy || (chosen.method === 'locker' && !lockerId)}
          >
            {busy ? 'Placing the order…' : 'Place order and pay'}
          </Button>
          {chosen.method === 'locker' && !lockerId ? (
            <p className="text-center text-xs text-fg-subtle">
              Choose a parcel locker first.
            </p>
          ) : null}
        </Card>
      </div>
    </form>
  );
}
