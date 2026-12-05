// The Monthly learning kit box (collection `subscriptions`).
//
// Norbix Payments has no saved-card charging, so "recurring" here means: on
// each subscriber's box day the workflow "Monthly kit box" (Scheduler, daily)
// makes that month's order and emails a link; the customer pays it like any
// other order (one click when signed in). Pause or cancel any time.

import { resolveDelivery } from '../src/domain/delivery.ts';
import type { CheckoutInput } from '../src/domain/types.ts';
import type { Customer } from './accounts.ts';
import { getCatalog } from './catalog.ts';
import { settings } from './config.ts';
import { HttpError } from './http.ts';
import { recordId, serviceClient, toMoney, fromMoney } from './norbix.ts';
import { findFirst, findSome, insert, update, type Row } from './records.ts';

const view = (row: Row) => ({
  id: recordId(row),
  status: String(row.status),
  price: fromMoney(row.price),
  nextBoxAt: row.next_box_at
    ? new Date(Number(row.next_box_at)).toISOString()
    : undefined,
  boxes: Number(row.boxes ?? 0),
  delivery: `${row.carrier === 'dpd' ? 'DPD' : 'Omniva'} ${row.delivery_method === 'locker' ? `parcel locker ${row.locker_name}` : `courier to ${row.address}, ${row.city}`}`,
});

export async function mySubscriptions(customer: Customer) {
  const rows = await findSome(
    serviceClient(),
    'subscriptions',
    { customer: customer.userId },
    10,
  );
  return rows.map(view);
}

export async function subscribe(
  customer: Customer,
  body: Record<string, unknown>,
  lang = 'lt',
) {
  const client = serviceClient();
  const box = (await getCatalog(false, lang)).monthlyBox;
  if (!box) throw new HttpError(404, 'The monthly box is not on sale.');
  if (
    await findFirst(client, 'subscriptions', {
      customer: customer.userId,
      status: 'active',
    })
  )
    throw new HttpError(409, 'You already have an active monthly box.');
  const input = body as unknown as CheckoutInput;
  const delivery = resolveDelivery({
    ...input,
    customer: { ...(input.customer ?? {}) },
  } as CheckoutInput);
  const phone =
    typeof input.customer?.phone === 'string'
      ? input.customer.phone.trim()
      : '';
  if (!/^[+\d\s()-]{7,25}$/.test(phone))
    throw new HttpError(400, 'Please check the phone number.');
  if (input.acceptedTerms !== true)
    throw new HttpError(400, 'Please accept the terms of sale.');
  const id = await insert(client, 'subscriptions', {
    customer: customer.userId,
    email: customer.email,
    first_name: customer.firstName,
    last_name: customer.lastName,
    phone,
    status: 'active',
    language: lang,
    price: toMoney(box.price),
    // The first box is made right away (below); then every month.
    next_box_at: Date.now(),
    boxes: 0,
    delivery_method: delivery.method,
    carrier: delivery.carrier,
    locker_id: delivery.lockerId ?? '',
    locker_name: delivery.lockerName ?? '',
    country: delivery.country,
    city: delivery.city,
    address: delivery.address,
    postal_code: delivery.postalCode,
  });
  const workflow = settings.boxOrderWorkflowId;
  if (workflow)
    await client.api.code.invokeCodeWorkflow({
      id: workflow,
      payload: { subscriptionId: id },
      waitSeconds: 20,
    });
  return { id };
}

export async function changeSubscription(
  customer: Customer,
  id: string,
  status: unknown,
) {
  if (status !== 'active' && status !== 'paused' && status !== 'cancelled')
    throw new HttpError(400, 'Unknown status.');
  const client = serviceClient();
  if (!/^[a-f0-9]{24}$/.test(id)) throw new HttpError(404, 'Not found.');
  const row = await findFirst(client, 'subscriptions', {
    _id: { $oid: id },
    customer: customer.userId,
  });
  if (!row || row.status === 'cancelled')
    throw new HttpError(404, 'Not found.');
  await update(client, 'subscriptions', id, { status });
  return view({ ...row, status });
}
