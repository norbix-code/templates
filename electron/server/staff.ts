// The Warehouse page (/staff) for logins with the role "Shop staff": stock
// levels, low-stock alerts, open orders, restock, and "book shipment".
//
// Booking a parcel with DPD or Omniva is SIMULATED: it makes a tracking number
// that looks like one and marks the order shipped. A real shop would call the
// carrier's API here (or from a Norbix workflow) with its own contract keys.

import { randomInt } from 'node:crypto';
import type { Customer } from './accounts.ts';
import { forgetCatalog } from './catalog.ts';
import { HttpError } from './http.ts';
import { fromMoney, recordId, serviceClient } from './norbix.ts';
import { findAll, findFirst, findSome, update } from './records.ts';
import { restock } from './stock.ts';

export function requireStaff(customer: Customer | undefined): Customer {
  if (!customer) throw new HttpError(401, 'Please sign in first.');
  if (!customer.isStaff)
    throw new HttpError(403, 'The Warehouse page is for shop staff.');
  return customer;
}

export async function warehouse() {
  const client = serviceClient();
  const [stock, variants, alerts, open, recent] = await Promise.all([
    findAll(client, 'stock'),
    findAll(client, 'variants'),
    findSome(client, 'stock_alerts', { handled: false }, 50),
    findSome(client, 'orders', { status: 'paid' }, 50),
    findSome(
      client,
      'orders',
      { status: { $in: ['awaiting-payment', 'shipped', 'cancelled'] } },
      20,
    ),
  ]);
  const order = (o: Record<string, unknown>) => ({
    id: recordId(o),
    reference: String(o.reference),
    status: String(o.status),
    email: String(o.email),
    name: `${o.first_name ?? ''} ${o.last_name ?? ''}`.trim(),
    total: fromMoney(o.total),
    carrier: o.carrier === 'dpd' ? 'DPD' : 'Omniva',
    method: o.delivery_method === 'locker' ? 'locker' : 'courier',
    place:
      o.delivery_method === 'locker'
        ? String(o.locker_name ?? '')
        : `${o.city}, ${o.country}`,
    items: ((o.items ?? []) as Record<string, unknown>[]).map(
      (i) =>
        `${i.quantity} × ${i.title}${i.variant_title ? ` (${i.variant_title})` : ''}`,
    ),
    tracking: String(o.tracking ?? ''),
    // Money came after the hold ran out (workflow "Order paid"): refund it or re-hold the parts.
    paidLate: Boolean(o.late_payment_at),
    createdAt: new Date(
      Number((o._meta as { createdOn?: number })?.createdOn ?? 0),
    ).toISOString(),
  });
  const market = new Map(variants.map((v) => [String(v.sku), v]));
  return {
    stock: stock
      .map((s) => ({
        ...marketOf(market.get(String(s.sku))),
        sku: String(s.sku),
        product: String(s.product_title),
        variant: String(s.variant_title),
        available: Number(s.available),
        threshold: Number(s.threshold),
        bin: String(s.bin ?? ''),
      }))
      .sort((a, b) => a.available - a.threshold - (b.available - b.threshold)),
    alerts: alerts.map((a) => ({
      sku: String(a.sku),
      product: String(a.product_title),
      available: Number(a.available),
    })),
    toShip: open.map(order),
    recent: recent.map(order),
  };
}

export async function restockSku(body: Record<string, unknown>) {
  const sku = typeof body.sku === 'string' ? body.sku : '';
  const quantity = Number(body.quantity);
  if (!sku || !Number.isInteger(quantity) || quantity < 1 || quantity > 500)
    throw new HttpError(400, 'Restock 1 to 500 units.');
  const row = await restock(serviceClient(), sku, quantity);
  forgetCatalog();
  return { sku, available: Number(row.available) };
}

export async function bookShipment(id: string) {
  const client = serviceClient();
  if (!/^[a-f0-9]{24}$/.test(id)) throw new HttpError(404, 'Order not found.');
  const row = await findFirst(client, 'orders', { _id: { $oid: id } });
  if (!row) throw new HttpError(404, 'Order not found.');
  if (row.status !== 'paid')
    throw new HttpError(409, 'Only paid orders are shipped.');
  // SIMULATED carrier booking: a made-up tracking number in the carrier's style.
  const digits = String(randomInt(10 ** 9, 10 ** 10));
  const tracking =
    row.carrier === 'dpd' ? `SIM-DPD-0${digits}` : `SIM-OMNIVA-CE${digits}EE`;
  await update(
    client,
    'orders',
    id,
    { status: 'shipped', shipped_at: Date.now(), tracking },
    { status: 'paid' },
  );
  return { tracking };
}

/** Price, cheapest Lithuanian competitor, landed cost and margin of one SKU (npm run prices). */
function marketOf(v: Record<string, unknown> | undefined) {
  if (!v) return {};
  const price = fromMoney(v.price);
  const cost = v.cost ? fromMoney(v.cost) : undefined;
  return {
    price,
    cost,
    margin: cost ? Math.round(((price - cost) / price) * 100) : undefined,
    competitorPrice: v.competitor_price
      ? fromMoney(v.competitor_price)
      : undefined,
    competitorSite: v.competitor_site ? String(v.competitor_site) : undefined,
    pricingNote: v.pricing_note ? String(v.pricing_note) : undefined,
  };
}
