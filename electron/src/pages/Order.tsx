// The receipt page (/orders/:token): status, items, delivery, and "Pay".

import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.ts';
import {
  Badge,
  Button,
  Card,
  Notice,
  Spinner,
  STATUS_TONE,
} from '../components/ui.tsx';
import { formatDateTime, money, statusLabel } from '../domain/format.ts';
import type { OrderView } from '../domain/types.ts';
import { useStore } from '../store.tsx';

export function OrderView_({
  order,
  pay,
}: {
  order: OrderView;
  pay: () => Promise<{ paymentUrl?: string; paid?: boolean }>;
}) {
  const { config } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [current, setCurrent] = useState(order);

  async function onPay() {
    setBusy(true);
    setError('');
    try {
      const answer = await pay();
      if (answer.paymentUrl) window.location.assign(answer.paymentUrl);
      else setCurrent({ ...current, status: 'paid', canPay: false });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const d = current.delivery;
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-5 py-10 sm:px-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[34px] font-semibold text-ink">
          Order {current.reference}
        </h1>
        <Badge tone={STATUS_TONE[current.status]}>
          {statusLabel[current.status]}
        </Badge>
      </div>
      {current.status === 'awaiting-payment' && current.canPay ? (
        <Card className="space-y-3 border-amber-200 bg-amber-50 p-5">
          <p className="font-semibold">
            Your parts are on hold until {formatDateTime(current.holdUntil!)}.
          </p>
          <p className="text-sm text-fg-muted">
            {config?.payments === 'simulated'
              ? 'This example shop simulates the payment: the button marks the order paid the way a real payment would (Norbix workflow "Order paid"). No money moves.'
              : `You pay on ${config?.paymentProvider}'s secure page and come back here.`}
          </p>
          <Button
            className="w-full py-3 sm:w-auto"
            disabled={busy}
            onClick={onPay}
          >
            {busy
              ? 'One moment…'
              : `Pay ${money(current.quote.total)}${config?.payments === 'simulated' ? ' (simulated)' : ''}`}
          </Button>
          {error ? <Notice tone="error">{error}</Notice> : null}
        </Card>
      ) : null}
      {current.status === 'paid' ? (
        <Notice tone="success">
          Thank you! The order is paid; a confirmation email is on its way. We
          pack it within one working day.
        </Notice>
      ) : null}
      {current.status === 'shipped' ? (
        <Notice tone="success">
          Shipped. Tracking number: {current.tracking} (simulated booking).
        </Notice>
      ) : null}
      {current.status === 'cancelled' ? (
        <Notice>
          This order was not paid in time; its parts went back on the shelf.
        </Notice>
      ) : null}
      <Card className="p-5">
        <ul className="divide-y divide-border-token text-sm">
          {current.quote.lines.map((l) => (
            <li key={l.key} className="flex justify-between gap-4 py-2">
              <span>
                {l.quantity} × {l.title}
                {l.variantTitle ? (
                  <span className="text-fg-subtle"> · {l.variantTitle}</span>
                ) : null}
              </span>
              <span className="whitespace-nowrap">
                {l.lineTotal ? money(l.lineTotal - l.discount) : 'Free'}
              </span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 border-t border-border-token pt-3 text-sm">
          {current.quote.discount ? (
            <div className="flex justify-between text-success-fg">
              <dt>{current.quote.discountLabel}</dt>
              <dd>−{money(current.quote.discount)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between">
            <dt className="text-fg-muted">Delivery</dt>
            <dd>
              {current.quote.shipping ? money(current.quote.shipping) : 'Free'}
            </dd>
          </div>
          <div className="flex justify-between text-base font-bold">
            <dt>Total</dt>
            <dd>{money(current.quote.total)}</dd>
          </div>
        </dl>
      </Card>
      {d ? (
        <Card className="p-5 text-sm">
          <p className="font-semibold">Delivery</p>
          <p className="mt-1 text-fg-muted">
            {d.carrierName}{' '}
            {d.method === 'locker'
              ? `parcel locker: ${d.lockerName}, ${d.address}, ${d.city}`
              : `courier: ${d.address}, ${d.postalCode} ${d.city}, ${d.country}`}
          </p>
          <p className="mt-2 text-fg-subtle">
            Ordered {formatDateTime(current.createdAt)} · confirmation to{' '}
            {current.email}
          </p>
        </Card>
      ) : null}
    </div>
  );
}

export function OrderPage() {
  const token = window.location.pathname.split('/').pop() ?? '';
  const [order, setOrder] = useState<OrderView | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(
    () =>
      api<OrderView>(`/api/orders/${token}`).then(setOrder, (e) =>
        setError(e.message),
      ),
    [token],
  );
  useEffect(() => {
    void load();
  }, [load]);
  if (error)
    return (
      <div className="mx-auto max-w-3xl px-5 py-16">
        <Notice tone="error">{error}</Notice>
      </div>
    );
  if (!order) return <Spinner />;
  return (
    <OrderView_
      key={order.id}
      order={order}
      pay={() => api(`/api/orders/${token}/pay`, {})}
    />
  );
}
