// What an order looks like to the customer, from its stored fields. Shared by
// the server (receipt, account list and detail, "Pay") and the browser.

import type { OrderStatus } from './types.ts';

/**
 * An unpaid order whose hold ran out is "expired": it cannot be paid any more
 * and the customer orders again. True both before the 15-minute sweep cancels
 * it (still "awaiting-payment") and after (cancelled, stock back). Read-only
 * and fail-safe: no hold time, or paid / shipped, is never expired. A monthly
 * box order holds nothing until it is paid (stock_state "none": paying holds
 * its parts then), so it never expires either.
 */
export function isExpired(
  status: string,
  holdUntil: number,
  stockState: string,
  now = Date.now(),
): boolean {
  if (status !== 'awaiting-payment' && status !== 'cancelled') return false;
  if (stockState === 'none') return false;
  return Number.isFinite(holdUntil) && holdUntil > 0 && holdUntil <= now;
}

/** The label the pages show: "expired" wins over the stored status. */
export const shownStatus = (order: {
  status: OrderStatus;
  expired?: boolean;
}): OrderStatus | 'expired' => (order.expired ? 'expired' : order.status);
