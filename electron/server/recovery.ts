// Cart recovery (collection `cart_recoveries`).
//
// At checkout the customer may tick "remind me if I do not finish paying".
// The shop then saves the cart with a private link. The Scheduler task "Cart
// reminders" (every 15 minutes) does the rest in Norbix:
//   - after REMINDER_HOURS (24 h): the first email with the link,
//   - after twice that (48 h): the second email with a 10% code,
//   - after HOLD_HOURS (72 h): the order is cancelled and its stock goes back.
// Paying the order ends the reminders (workflow "Order paid").

import { createHash, randomBytes } from 'node:crypto';
import type { Norbix } from '@norbix.ai/ts';
import { normaliseLines, RECOVERY_CODE } from '../src/domain/pricing.ts';
import type { CartLine, CheckoutInput } from '../src/domain/types.ts';
import { settings } from './config.ts';
import { HttpError } from './http.ts';
import { recordId, serviceClient } from './norbix.ts';
import { findFirst, insert, update, type Row } from './records.ts';
import { giveBack, type StockLine } from './stock.ts';

const HOUR = 3_600_000;
const sha = (v: string) => createHash('sha256').update(v).digest('hex');
const reminderHours = () => Number(process.env.REMINDER_HOURS || 24);

const sameCart = (a: CartLine[], b: CartLine[]) =>
  JSON.stringify(normaliseLines(a).sort(byKey)) ===
  JSON.stringify(normaliseLines(b).sort(byKey));
const byKey = (x: CartLine, y: CartLine) =>
  `${x.sku ?? ''}${x.bundle ?? ''}`.localeCompare(
    `${y.sku ?? ''}${y.bundle ?? ''}`,
  );

export async function registerRecovery(
  client: Norbix,
  order: Row,
  input: CheckoutInput,
  _receipt: string,
) {
  const token = randomBytes(32).toString('hex');
  const created = Date.now();
  await insert(client, 'cart_recoveries', {
    order: recordId(order),
    email: String(order.email),
    first_name: String(order.first_name ?? ''),
    state: 'active',
    link: `${settings.appUrl}/recover#${token}`,
    code: `COMEBACK-${randomBytes(6).toString('hex').toUpperCase()}`,
    first_due_at: created + reminderHours() * HOUR,
    second_due_at: created + 2 * reminderHours() * HOUR,
    expires_at: Number(order.hold_until),
    first_sent: false,
    second_sent: false,
    token_hash: sha(token),
    lines: normaliseLines(input.lines).map((l) => ({
      sku: l.sku ?? '',
      bundle: l.bundle ?? '',
      quantity: l.quantity,
    })),
  });
}

const cleanLines = (row: Row): CartLine[] =>
  ((row.lines ?? []) as Row[]).map((l) =>
    l.sku
      ? { sku: String(l.sku), quantity: Number(l.quantity) }
      : { bundle: String(l.bundle), quantity: Number(l.quantity) },
  );

async function byToken(token: unknown): Promise<Row> {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token))
    throw new HttpError(404, 'This link is not valid.');
  const row = await findFirst(serviceClient(), 'cart_recoveries', {
    token_hash: sha(token),
  });
  if (!row) throw new HttpError(404, 'This link is not valid.');
  return row;
}

/** What the link restores: the cart, and the code once the second email went out. */
export async function previewRecovery(token: unknown) {
  const row = await byToken(token);
  // "restored": the customer came back through the link; no more reminders,
  // but the cart (and a code the second email gave) still work until it ends.
  const open = row.state === 'active' || row.state === 'restored';
  const active = open && Number(row.expires_at) > Date.now();
  return {
    state: active ? 'active' : String(open ? 'expired' : row.state),
    lines: active ? cleanLines(row) : [],
    code: active && row.second_sent === true ? String(row.code) : undefined,
    expiresAt: new Date(Number(row.expires_at)).toISOString(),
  };
}

/** "No more reminders, thanks." */
export async function stopRecovery(token: unknown) {
  const row = await byToken(token);
  if (row.state === 'active')
    await update(serviceClient(), 'cart_recoveries', recordId(row), {
      state: 'stopped',
    });
}

/** A COMEBACK-… code is valid for the cart it was made for, after the second email. */
export async function checkRecoveryCode(
  coupon: unknown,
  lines: CartLine[],
): Promise<boolean> {
  const code = typeof coupon === 'string' ? coupon.trim().toUpperCase() : '';
  if (!RECOVERY_CODE.test(code)) return false;
  const row = await findFirst(serviceClient(), 'cart_recoveries', { code });
  if (
    !row ||
    (row.state !== 'active' && row.state !== 'restored') ||
    row.second_sent !== true ||
    Number(row.expires_at) <= Date.now()
  )
    throw new HttpError(400, 'This code has expired or is not for this cart.');
  if (!sameCart(cleanLines(row), lines))
    throw new HttpError(
      400,
      'This code works for the cart from your reminder email only.',
    );
  return true;
}

/**
 * "Back to my cart": the old unpaid order is cancelled and its stock goes back
 * on the shelf (the new checkout holds it again at today's prices). The saved
 * cart becomes "restored": no more reminders (the sweep looks at "active"
 * only); a code the second email already gave keeps working for this cart.
 */
export async function restoreRecovery(token: unknown) {
  const preview = await previewRecovery(token);
  if (preview.state !== 'active')
    throw new HttpError(410, 'This cart has expired.');
  const row = await byToken(token);
  const client = serviceClient();
  const order = await findFirst(client, 'orders', {
    _id: { $oid: String(row.order) },
  });
  if (
    order &&
    order.status === 'awaiting-payment' &&
    order.stock_state === 'held'
  ) {
    await update(
      client,
      'orders',
      recordId(order),
      { status: 'cancelled', stock_state: 'released' },
      { stock_state: 'held' },
    );
    await giveBack(client, (order.stock_lines ?? []) as StockLine[]);
  }
  if (row.state === 'active')
    await update(
      client,
      'cart_recoveries',
      recordId(row),
      { state: 'restored' },
      { state: 'active' },
    );
  return preview;
}
