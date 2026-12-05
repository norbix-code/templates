// The warehouse (collection `stock`, one row per SKU).
//
// An order takes its units off the shelf when it is placed ("held"), so two
// customers can never buy the last board twice. Every write is conditional:
// Norbix changes a row only if its `revision` is still the one we read, and
// refuses otherwise; then we read again and retry. If one SKU of the cart is
// short, the units already taken for that cart go back: a cart is held whole
// or not at all (as in the shop this template started from).
//
// Unpaid orders give their units back after HOLD_HOURS: the Scheduler task
// "Cart reminders" starts the workflow "Release order" for them.

import { randomUUID } from 'node:crypto';
import type { Norbix } from '@norbix.ai/ts';
import { HttpError } from './http.ts';
import { recordId } from './norbix.ts';
import { findFirst, insert, update, type Row } from './records.ts';

const ATTEMPTS = 6;

export interface StockLine {
  sku: string;
  quantity: number;
}

export const demandToLines = (demand: Record<string, number>): StockLine[] =>
  Object.entries(demand)
    .filter(([, quantity]) => quantity > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([sku, quantity]) => ({ sku, quantity }));

async function changeAvailable(
  client: Norbix,
  sku: string,
  delta: number,
  title?: string,
): Promise<Row> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const row = await findFirst(client, 'stock', { sku });
    if (!row)
      throw new HttpError(409, `${title ?? sku} is not stocked any more.`);
    const available = Number(row.available ?? 0);
    const next = available + delta;
    if (next < 0)
      throw new HttpError(
        409,
        available > 0
          ? `Only ${available} × ${title ?? sku} left. Please lower the quantity.`
          : `${title ?? sku} has just sold out.`,
      );
    try {
      await update(
        client,
        'stock',
        recordId(row),
        { available: next, revision: randomUUID() },
        { revision: row.revision ?? null },
      );
      return { ...row, available: next };
    } catch (error) {
      // Someone else changed this row since we read it: read again.
      if (attempt === ATTEMPTS - 1) throw error;
    }
  }
  throw new HttpError(409, 'The stock just changed. Please try again.');
}

/** Low on the shelf: one alert row per SKU per day (a new row emails the warehouse). */
async function alertIfLow(client: Norbix, row: Row) {
  const available = Number(row.available ?? 0);
  const threshold = Number(row.threshold ?? 0);
  if (available > threshold) return;
  const alertKey = `${row.sku}:${new Date().toISOString().slice(0, 10)}`;
  try {
    if (await findFirst(client, 'stock_alerts', { alert_key: alertKey }))
      return;
    await insert(client, 'stock_alerts', {
      alert_key: alertKey,
      sku: row.sku,
      product_title: `${row.product_title ?? ''} (${row.variant_title ?? ''})`,
      available,
      threshold,
      handled: false,
    });
  } catch (error) {
    // An alert must never block a sale.
    console.error('Stock alert not saved:', (error as Error).message);
  }
}

/** Takes the whole cart off the shelf, or nothing. */
export async function hold(
  client: Norbix,
  lines: StockLine[],
  titles: Record<string, string> = {},
): Promise<void> {
  const taken: StockLine[] = [];
  try {
    for (const line of lines) {
      const row = await changeAvailable(
        client,
        line.sku,
        -line.quantity,
        titles[line.sku],
      );
      taken.push(line);
      await alertIfLow(client, row);
    }
  } catch (error) {
    await giveBack(client, taken);
    throw error;
  }
}

/** Puts units back on the shelf (a cancelled cart, a failed checkout, a restock). */
export async function giveBack(
  client: Norbix,
  lines: StockLine[],
): Promise<void> {
  for (const line of lines) {
    try {
      await changeAvailable(client, line.sku, line.quantity);
    } catch (error) {
      console.error(
        `Could not return ${line.quantity} × ${line.sku}:`,
        (error as Error).message,
      );
    }
  }
}

/** Staff restock: adds units and marks today's alert for that SKU as handled. */
export async function restock(
  client: Norbix,
  sku: string,
  quantity: number,
): Promise<Row> {
  const row = await changeAvailable(client, sku, quantity);
  const alert = await findFirst(client, 'stock_alerts', {
    sku,
    handled: false,
  });
  if (alert && Number(row.available) > Number(row.threshold))
    await update(client, 'stock_alerts', recordId(alert), { handled: true });
  return row;
}
