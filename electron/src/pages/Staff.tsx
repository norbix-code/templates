import { t } from '../i18n.ts';
// The Warehouse page (role "Shop staff"): what to ship, what runs low, restock.

import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.ts';
import {
  Badge,
  Button,
  Card,
  inputClass,
  Notice,
  Spinner,
  STATUS_TONE,
} from '../components/ui.tsx';
import { formatDateTime, money, statusLabel } from '../domain/format.ts';
import { useStore } from '../store.tsx';

interface StaffOrder {
  id: string;
  reference: string;
  status: string;
  email: string;
  name: string;
  total: number;
  carrier: string;
  method: 'locker' | 'courier';
  place: string;
  items: string[];
  tracking: string;
  paidLate: boolean;
  createdAt: string;
}
interface Warehouse {
  stock: {
    price?: number;
    cost?: number;
    margin?: number;
    competitorPrice?: number;
    competitorSite?: string;
    pricingNote?: string;
    sku: string;
    product: string;
    variant: string;
    available: number;
    threshold: number;
    bin: string;
  }[];
  alerts: { sku: string; product: string; available: number }[];
  toShip: StaffOrder[];
  recent: StaffOrder[];
}

export function Staff() {
  const { me, reloadCatalog } = useStore();
  const [data, setData] = useState<Warehouse | null>(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const load = useCallback(
    () =>
      api<Warehouse>('/api/staff/warehouse').then(setData, (e) =>
        setError(e.message),
      ),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);
  if (!me.isStaff)
    return (
      <Notice>
        {t('The Warehouse page is for shop staff. Sign in with a staff login.')}
      </Notice>
    );
  if (error)
    return (
      <div className="mx-auto max-w-3xl px-5 py-16">
        <Notice tone="error">{error}</Notice>
      </div>
    );
  if (!data) return <Spinner />;
  const low = data.stock.filter((s) => s.available <= s.threshold);
  const rows = data.stock.filter(
    (s) =>
      !filter ||
      `${s.sku} ${s.product}`.toLowerCase().includes(filter.toLowerCase()),
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-5 py-10 sm:px-8">
      <div>
        <h1 className="text-[34px] font-semibold text-ink">{t('Warehouse')}</h1>
        <p className="text-sm text-fg-muted">
          {data.toShip.length} {t('paid orders to ship ·')} {low.length}{' '}
          {t('SKUs at or below their threshold ·')} {data.alerts.length}{' '}
          {t('open alerts')}
        </p>
      </div>
      <Card className="p-5">
        <h2 className="mb-3 text-xl font-semibold text-ink">
          {t('To pack and ship')}
        </h2>
        {!data.toShip.length ? (
          <p className="text-sm text-fg-muted">{t('Nothing to ship. 🎉')}</p>
        ) : null}
        <ul className="divide-y divide-border-token">
          {data.toShip.map((o) => (
            <li
              key={o.id}
              className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm"
            >
              <div>
                <p className="font-semibold">
                  {o.reference} · {o.name}{' '}
                  <span className="font-normal text-fg-subtle">
                    {formatDateTime(o.createdAt)}
                  </span>
                </p>
                <p className="text-fg-muted">{o.items.join(' · ')}</p>
                <p className="text-fg-subtle">
                  {t(
                    o.method === 'locker'
                      ? '{carrier} locker: {place}'
                      : '{carrier} courier: {place}',
                    { carrier: o.carrier, place: o.place },
                  )}
                </p>
              </div>
              <Button
                onClick={async () => (
                  await api(`/api/staff/orders/${o.id}/ship`, {}),
                  await load()
                )}
              >
                {t('Book')} {o.carrier} {t('shipment (simulated)')}
              </Button>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-ink">{t('Stock')}</h2>
          <input
            className={`${inputClass} max-w-xs`}
            placeholder={t('Filter by SKU or product')}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-fg-subtle">
              <tr>
                <th className="py-2">{t('SKU')}</th>
                <th>{t('Product')}</th>
                <th>{t('Bin')}</th>
                <th className="text-right">{t('Price')}</th>
                <th className="text-right">{t('Cheapest in LT')}</th>
                <th className="text-right">{t('Margin')}</th>
                <th className="text-right">{t('Available')}</th>
                <th className="text-right">{t('Restock')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-token">
              {rows.slice(0, 60).map((s) => (
                <tr key={s.sku}>
                  <td className="py-2 font-mono text-xs">{s.sku}</td>
                  <td>
                    {s.product}{' '}
                    <span className="text-fg-subtle">· {s.variant}</span>
                  </td>
                  <td className="text-fg-subtle">{s.bin}</td>
                  <td className="text-right" title={s.pricingNote}>
                    {s.price ? money(s.price) : '–'}
                  </td>
                  <td
                    className="text-right text-fg-muted"
                    title={s.competitorSite}
                  >
                    {s.competitorPrice ? money(s.competitorPrice) : '–'}
                  </td>
                  <td className="text-right">
                    {s.margin === undefined ? (
                      <span className="text-fg-subtle">–</span>
                    ) : (
                      <Badge
                        tone={
                          s.margin >= 30
                            ? 'green'
                            : s.margin >= 15
                              ? 'amber'
                              : 'red'
                        }
                      >
                        {s.margin}%
                      </Badge>
                    )}
                  </td>
                  <td className="text-right">
                    {s.available <= 0 ? (
                      <Badge tone="red">0</Badge>
                    ) : s.available <= s.threshold ? (
                      <Badge tone="amber">
                        {s.available} (≤ {s.threshold})
                      </Badge>
                    ) : (
                      s.available
                    )}
                  </td>
                  <td className="text-right">
                    <form
                      className="inline-flex gap-1"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await api('/api/staff/restock', {
                          sku: s.sku,
                          quantity: Number(amounts[s.sku] || 10),
                        });
                        await load();
                        await reloadCatalog();
                      }}
                    >
                      <input
                        aria-label={t('Restock {sku}', { sku: s.sku })}
                        className="w-16 rounded-token border border-border-token px-2 py-1 text-right"
                        placeholder="10"
                        value={amounts[s.sku] ?? ''}
                        onChange={(e) =>
                          setAmounts({
                            ...amounts,
                            [s.sku]: e.target.value.replace(/\D/g, ''),
                          })
                        }
                      />
                      <button className="rounded-token px-2 py-1 text-brand ring-1 ring-inset ring-border-token hover:bg-slate-50">
                        +
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card className="p-5">
        <h2 className="mb-3 text-xl font-semibold text-ink">
          {t('Other recent orders')}
        </h2>
        <ul className="divide-y divide-border-token text-sm">
          {data.recent.map((o) => (
            <li
              key={o.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2"
            >
              <span className="font-semibold">{o.reference}</span>
              <span className="flex-1 text-fg-muted">{o.name}</span>
              {o.tracking ? (
                <span className="font-mono text-xs text-fg-subtle">
                  {o.tracking}
                </span>
              ) : null}
              {o.paidLate ? (
                <Badge tone="red">
                  {t('Paid after its hold ran out: refund or re-hold')}
                </Badge>
              ) : null}
              <Badge tone={STATUS_TONE[o.status]}>
                {t(statusLabel[o.status])}
              </Badge>
              <span className="w-20 text-right">{money(o.total)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
