// Paying for an order.
//
// PAYMENTS=simulated (the default): the "Pay" button starts the same workflow
// a real payment starts ("Order paid"), with provider "Simulated". No money
// moves and the receipt says so.
//
// PAYMENTS=norbix: Norbix Payments. The server makes a Norbix payment order
// (ord_…) for the order total and opens the provider's hosted checkout
// (Montonio: card or bank link; Neopay: bank link), in TEST mode unless
// PAYMENT_TEST_MODE=false (live keys). When the
// provider reports the payment, Norbix starts the workflow "Payment received"
// (trigger payments.order.paid), which starts "Order paid". The shop never
// sees card or bank details.

import { createHash } from 'node:crypto';
import { settings } from './config.ts';
import { HttpError } from './http.ts';
import { serviceClient } from './norbix.ts';

export interface PayableOrder {
  id: string;
  reference: string;
  buyerUserId: string;
  total: number;
  itemsKey: string;
  paymentOrderId?: string;
}

/** What the shop calls the payment step: "(test mode)" only while it is one. */
export const paymentLabel = (s: typeof settings = settings) =>
  s.payments === 'norbix'
    ? `${s.paymentProvider}${s.paymentTestMode ? ' (test mode)' : ''}`
    : 'Simulated';

/** Starts "Order paid" for a simulated payment and waits briefly for it. */
export async function simulatePayment(orderId: string): Promise<void> {
  if (!settings.orderPaidWorkflowId)
    throw new HttpError(
      503,
      'The workflow "Order paid" is not set up yet (npm run setup).',
    );
  const run = await serviceClient().api.code.invokeCodeWorkflow({
    id: settings.orderPaidWorkflowId,
    payload: { orderId, provider: 'Simulated', paymentOrderId: '' },
    waitSeconds: 15,
  });
  if (run.status === 'failed' || run.status === 'cancelled') {
    console.error('Order paid failed:', run.error?.message);
    throw new HttpError(
      502,
      'The payment could not be recorded. Please try again.',
    );
  }
}

/** The Norbix payment order for this shop order (made once, reused on retries). */
async function ensurePaymentOrder(order: PayableOrder): Promise<string> {
  if (order.paymentOrderId) return order.paymentOrderId;
  const created = await serviceClient().api.payments.createPaymentOrder({
    buyerUserId: order.buyerUserId,
    merchantReference: order.reference,
    idempotencyKey: `electron:payment:${order.id}`,
    currency: 'EUR',
    priceVersion: createHash('sha256').update(order.itemsKey).digest('hex'),
    lines: [
      {
        sku: order.reference,
        title: `Electron order ${order.reference}`,
        quantity: 1,
        unitAmountMinor: order.total,
      },
    ],
    metadata: { storeOrderId: order.id },
  });
  if (typeof created.id !== 'string' || !created.id.startsWith('ord_'))
    throw new HttpError(
      502,
      'The payment could not be prepared. Please try again.',
    );
  return created.id;
}

/** Returns the provider's checkout page for the buyer, and the payment order id to save. */
export async function startCheckout(order: PayableOrder, returnUrl: string) {
  if (!settings.paymentIntegrationId)
    throw new HttpError(
      503,
      'No payment provider is connected (PAYMENT_INTEGRATION_ID).',
    );
  const paymentOrderId = await ensurePaymentOrder(order);
  const method =
    process.env.PAYMENT_METHOD ||
    (settings.paymentProvider === 'Montonio' ? 'card' : 'bankLink');
  const answer = await serviceClient().api.payments.startPaymentCheckout({
    id: paymentOrderId,
    integrationId: settings.paymentIntegrationId,
    method,
    returnUrl,
  });
  const url = answer.checkout?.paymentUrl;
  if (!url || !url.startsWith('https://'))
    throw new HttpError(
      502,
      'The payment page could not be opened. Please try again.',
    );
  return { paymentUrl: url, paymentOrderId };
}
