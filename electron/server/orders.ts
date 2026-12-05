// Orders (collection `orders`): placing one, the receipt page, a customer's
// order history, paying.
//
// The receipt page needs no account: its address carries a random key
// (/orders/<key>); Norbix stores only the key's hash. A signed-in customer
// also sees their orders under Account.

import { createHash, randomBytes } from 'node:crypto';
import type { Norbix } from '@norbix.ai/ts';
import { resolveDelivery } from '../src/domain/delivery.ts';
import { isExpired } from '../src/domain/orders.ts';
import { calculateQuote, InputError } from '../src/domain/pricing.ts';
import type {
  CheckoutInput,
  DeliveryDetails,
  OrderStatus,
  OrderView,
  PricedLine,
  Quote,
} from '../src/domain/types.ts';
import type { Customer } from './accounts.ts';
import { guestBuyer } from './accounts.ts';
import { forgetCatalog, getCatalog } from './catalog.ts';
import { settings } from './config.ts';
import { HttpError } from './http.ts';
import {
  fromMoney,
  recordId,
  refId,
  serviceClient,
  toMoney,
} from './norbix.ts';
import { simulatePayment, startCheckout } from './payments.ts';
import { checkRecoveryCode, registerRecovery } from './recovery.ts';
import { findFirst, findSome, insert, update, type Row } from './records.ts';
import { demandToLines, hold, giveBack, type StockLine } from './stock.ts';

const sha = (value: string) => createHash('sha256').update(value).digest('hex');

/** The receipt key comes from the browser's checkout key: a retry finds the same order. */
const receiptKey = (idempotencyKey: string) =>
  sha(`electron-receipt:${idempotencyKey}`);
const reference = () => `EL-${randomBytes(4).toString('hex').toUpperCase()}`;

function validate(body: Record<string, unknown>): CheckoutInput {
  const input = body as unknown as CheckoutInput;
  const c = input.customer;
  if (!c || typeof c !== 'object')
    throw new InputError('Please fill in your details.');
  for (const field of ['firstName', 'lastName', 'email', 'phone'] as const)
    if (
      typeof c[field] !== 'string' ||
      !c[field].trim() ||
      c[field].length > 200
    )
      throw new InputError('Please fill in your name, email and phone.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email))
    throw new InputError('Please enter a valid email address.');
  if (!/^[+\d\s()-]{7,25}$/.test(c.phone))
    throw new InputError('Please check the phone number.');
  if (input.acceptedTerms !== true)
    throw new InputError('Please accept the terms of sale.');
  return input;
}

function itemsSnapshot(lines: PricedLine[]) {
  return lines.map((l) => ({
    type: l.type,
    sku: l.sku ?? '',
    bundle: l.bundle ?? '',
    title: l.title,
    variant_title: l.variantTitle,
    quantity: l.quantity,
    unit_price: l.unitPrice,
    line_total: l.lineTotal,
    discount: l.discount,
  }));
}

function deliveryFields(d: DeliveryDetails) {
  return {
    delivery_method: d.method,
    carrier: d.carrier,
    locker_id: d.lockerId ?? '',
    locker_name: d.lockerName ?? '',
    country: d.country,
    city: d.city,
    address: d.address,
    postal_code: d.postalCode,
  };
}

export async function placeOrder(
  body: Record<string, unknown>,
  customer?: Customer,
  lang = 'lt',
) {
  const key = body.idempotencyKey;
  if (typeof key !== 'string' || !/^[0-9a-f-]{36}$/i.test(key))
    throw new InputError('Please reload the page and try again.');
  const client = serviceClient();
  const token = receiptKey(key);

  // Pressed twice, or the answer got lost: the same order again.
  const earlier = await findFirst(client, 'orders', { idempotency_key: key });
  if (earlier) return { token, reference: String(earlier.reference) };

  const input = validate(body);
  const catalog = await getCatalog(true, lang);
  const recoveryCodeValid = await checkRecoveryCode(input.coupon, input.lines);
  const quote = calculateQuote(catalog, input.lines, {
    delivery: input.delivery,
    coupon: input.coupon,
    giftDeclined: input.giftDeclined,
    recoveryCodeValid,
  });
  if (!quote.lines.length) throw new InputError('Your cart is empty.');
  const delivery = resolveDelivery(input);
  const stockLines = demandToLines(quote.demand);
  const titles = Object.fromEntries(
    quote.lines.filter((l) => l.sku).map((l) => [l.sku!, l.title]),
  );

  await hold(client, stockLines, titles);
  forgetCatalog();
  const now = Date.now();
  let orderId: string;
  try {
    orderId = await insert(client, 'orders', {
      reference: reference(),
      status: 'awaiting-payment',
      source: 'shop',
      // Emails about this order go out in this language.
      language: lang,
      ...(customer
        ? { buyer: customer.userId, has_account: true }
        : { has_account: false }),
      email: input.customer.email.trim().toLowerCase(),
      first_name: input.customer.firstName.trim(),
      last_name: input.customer.lastName.trim(),
      phone: input.customer.phone.trim(),
      items: itemsSnapshot(quote.lines),
      stock_lines: stockLines,
      subtotal: toMoney(quote.subtotal),
      discount: toMoney(quote.discount),
      shipping: toMoney(quote.shipping),
      total: toMoney(quote.total),
      discount_label: quote.discountLabel,
      coupon: (input.coupon ?? '').trim().toUpperCase(),
      ...deliveryFields(delivery),
      hold_until: now + settings.holdHours * 3_600_000,
      stock_state: 'held',
      receipt_hash: sha(token),
      idempotency_key: key,
    });
  } catch (error) {
    await giveBack(client, stockLines);
    throw error;
  }
  const saved = await findFirst(client, 'orders', { receipt_hash: sha(token) });
  if (input.remindMe === true && saved)
    await registerRecovery(client, saved, input, token).catch((e) =>
      console.error('Cart reminder not saved:', (e as Error).message),
    );
  return { token, reference: String(saved?.reference ?? ''), orderId };
}

function toView(row: Row): OrderView {
  const items = (Array.isArray(row.items) ? row.items : []) as Row[];
  const lines: PricedLine[] = items.map((i) => ({
    key: `${i.type}:${i.sku || i.bundle}`,
    type: i.type as PricedLine['type'],
    sku: String(i.sku || '') || undefined,
    bundle: String(i.bundle || '') || undefined,
    title: String(i.title ?? ''),
    variantTitle: String(i.variant_title ?? ''),
    image: '',
    quantity: Number(i.quantity ?? 1),
    unitPrice: Number(i.unit_price ?? 0),
    lineTotal: Number(i.line_total ?? 0),
    discount: Number(i.discount ?? 0),
  }));
  const quote: Quote = {
    lines,
    subtotal: fromMoney(row.subtotal),
    discount: fromMoney(row.discount),
    discountLabel: String(row.discount_label ?? ''),
    shipping: fromMoney(row.shipping),
    total: fromMoney(row.total),
    freeShippingRemaining: 0,
    currency: 'EUR',
    demand: {},
  };
  const status = String(row.status) as OrderStatus;
  const holdUntil = Number(row.hold_until ?? 0);
  const meta = row._meta as { createdOn?: number } | undefined;
  return {
    id: recordId(row),
    reference: String(row.reference ?? ''),
    status,
    createdAt: new Date(meta?.createdOn ?? Date.now()).toISOString(),
    paidAt: row.paid_at
      ? new Date(Number(row.paid_at)).toISOString()
      : undefined,
    email: String(row.email ?? ''),
    quote,
    delivery: row.carrier
      ? {
          carrier: row.carrier as DeliveryDetails['carrier'],
          carrierName: row.carrier === 'dpd' ? 'DPD' : 'Omniva',
          method: row.delivery_method as DeliveryDetails['method'],
          country: String(row.country ?? ''),
          city: String(row.city ?? ''),
          address: String(row.address ?? ''),
          postalCode: String(row.postal_code ?? ''),
          lockerId: String(row.locker_id ?? '') || undefined,
          lockerName: String(row.locker_name ?? '') || undefined,
        }
      : undefined,
    tracking: String(row.tracking ?? '') || undefined,
    source: row.source === 'monthly-box' ? 'monthly-box' : 'shop',
    holdUntil: holdUntil ? new Date(holdUntil).toISOString() : undefined,
    // A monthly box holds nothing yet: paying it holds its parts (payOwnOrder).
    canPay:
      status === 'awaiting-payment' &&
      (holdUntil > Date.now() || row.stock_state === 'none'),
    expired: isExpired(status, holdUntil, String(row.stock_state ?? '')),
  };
}

async function byToken(client: Norbix, token: string): Promise<Row> {
  if (!/^[a-f0-9]{64}$/.test(token))
    throw new HttpError(404, 'We could not find that order.');
  const row = await findFirst(client, 'orders', { receipt_hash: sha(token) });
  if (!row) throw new HttpError(404, 'We could not find that order.');
  return row;
}

export async function receipt(token: string): Promise<OrderView> {
  return toView(await byToken(serviceClient(), token));
}

export async function customerOrders(customer: Customer): Promise<OrderView[]> {
  const rows = await findSome(
    serviceClient(),
    'orders',
    { buyer: customer.userId },
    50,
  );
  return rows.map(toView);
}

/** One of the customer's own orders (a monthly box is paid from here). */
export async function customerOrder(
  customer: Customer,
  id: string,
): Promise<OrderView & { token?: string }> {
  if (!/^[a-f0-9]{24}$/.test(id))
    throw new HttpError(404, 'We could not find that order.');
  const row = await findFirst(serviceClient(), 'orders', {
    _id: { $oid: id },
    buyer: customer.userId,
  });
  if (!row) throw new HttpError(404, 'We could not find that order.');
  return toView(row);
}

async function payRow(client: Norbix, row: Row, returnUrl: string) {
  const view = toView(row);
  if (view.status === 'paid' || view.status === 'shipped')
    return { paid: true };
  if (view.expired)
    throw new HttpError(
      410,
      'This order has expired: it was not paid in time and its parts went back on the shelf. Please order again.',
    );
  if (!view.canPay)
    throw new HttpError(
      409,
      'This order can no longer be paid. Its items went back on the shelf.',
    );

  if (settings.payments === 'simulated') {
    await simulatePayment(view.id);
    return { paid: true, simulated: true };
  }
  let buyer = refId(row.buyer);
  if (!buyer) {
    buyer = await guestBuyer();
    await update(client, 'orders', view.id, { buyer });
  }
  const { paymentUrl, paymentOrderId } = await startCheckout(
    {
      id: view.id,
      reference: view.reference,
      buyerUserId: buyer,
      total: view.quote.total,
      itemsKey: JSON.stringify(row.items) + view.quote.total,
      paymentOrderId: String(row.payment_order_id ?? '') || undefined,
    },
    returnUrl,
  );
  if (row.payment_order_id !== paymentOrderId)
    await update(client, 'orders', view.id, {
      payment_order_id: paymentOrderId,
      payment_provider: settings.paymentProvider,
    });
  return { paymentUrl };
}

export async function payByToken(token: string) {
  const client = serviceClient();
  return payRow(
    client,
    await byToken(client, token),
    `${settings.appUrl}/orders/${token}`,
  );
}

export async function payOwnOrder(customer: Customer, id: string) {
  const client = serviceClient();
  if (!/^[a-f0-9]{24}$/.test(id))
    throw new HttpError(404, 'We could not find that order.');
  const row = await findFirst(client, 'orders', {
    _id: { $oid: id },
    buyer: customer.userId,
  });
  if (!row) throw new HttpError(404, 'We could not find that order.');
  // A monthly box takes its parts off the shelf when it is paid for, not before.
  if (row.stock_state !== 'held' && row.status === 'awaiting-payment') {
    const lines = (row.stock_lines ?? []) as StockLine[];
    await hold(client, lines);
    await update(client, 'orders', id, {
      stock_state: 'held',
      hold_until: Date.now() + settings.holdHours * 3_600_000,
    });
    row.stock_state = 'held';
    row.hold_until = Date.now() + settings.holdHours * 3_600_000;
    forgetCatalog();
  }
  return payRow(client, row, `${settings.appUrl}/account/orders/${id}`);
}
