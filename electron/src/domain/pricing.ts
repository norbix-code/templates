// Prices a cart. The browser uses it to show the cart; the server runs the
// same function again at checkout with the catalogue it read from Norbix, so
// the price the customer pays never comes from the browser.
//
// Rules (the promotions themselves are records in Norbix, collection
// `promotions`):
// - a bundle costs its bundle price; its parts are not discounted again;
// - multi-buy: N different products from some categories → percent off them;
// - coupon: percent off items that are not in a bundle; the better of
//   multi-buy and coupon wins per line, they never add up;
// - gift: goods worth `threshold` or more add one free gift (can be declined);
// - shipping: parcel locker €2.99, courier €4.99, free from €75 after discounts.

import { countOf, NOUNS, translate } from '../i18n.ts';
import type {
  Bundle,
  CartLine,
  Catalog,
  DeliveryMethod,
  PricedLine,
  Product,
  Promotion,
  Quote,
  Variant,
} from './types.ts';

export class InputError extends Error {
  status = 400;
}

export const SHIPPING = { locker: 299, courier: 499, freeFrom: 7500 } as const;
export const MAX_QUANTITY = 20;

/** A cart-recovery code (second reminder email) is worth this much. */
export const RECOVERY_PERCENT = 10;
export const RECOVERY_CODE = /^COMEBACK-[A-F0-9]{12}$/;

export interface QuoteOptions {
  delivery?: DeliveryMethod;
  coupon?: string;
  giftDeclined?: boolean;
  /** The server checked this recovery code against the recovered cart. */
  recoveryCodeValid?: boolean;
  /** Price the cart even when stock is short (the cart view shows a warning instead). */
  allowShortStock?: boolean;
}

export function findVariant(
  catalog: Catalog,
  sku: string,
): { product: Product; variant: Variant } | undefined {
  for (const product of catalog.products) {
    const variant = product.variants.find((v) => v.sku === sku);
    if (variant) return { product, variant };
  }
  return undefined;
}

export function bundleListValue(catalog: Catalog, bundle: Bundle): number {
  return bundle.items.reduce(
    (sum, item) =>
      sum +
      (findVariant(catalog, item.sku)?.variant.price ?? 0) * item.quantity,
    0,
  );
}

/** Merges repeated lines and checks quantities. */
export function normaliseLines(input: unknown): CartLine[] {
  if (!Array.isArray(input) || input.length > 60)
    throw new InputError('This cart cannot be read.');
  const merged = new Map<string, CartLine>();
  for (const raw of input as CartLine[]) {
    const quantity = raw?.quantity;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY)
      throw new InputError(`Quantities go from 1 to ${MAX_QUANTITY}.`);
    const key =
      typeof raw.sku === 'string'
        ? `s:${raw.sku}`
        : typeof raw.bundle === 'string'
          ? `b:${raw.bundle}`
          : '';
    if (!key) throw new InputError('This cart cannot be read.');
    const before = merged.get(key);
    const total = (before?.quantity ?? 0) + quantity;
    if (total > MAX_QUANTITY)
      throw new InputError(`Quantities go from 1 to ${MAX_QUANTITY}.`);
    merged.set(
      key,
      raw.sku
        ? { sku: raw.sku, quantity: total }
        : { bundle: raw.bundle, quantity: total },
    );
  }
  return [...merged.values()];
}

function priceLines(catalog: Catalog, lines: CartLine[]) {
  const priced: PricedLine[] = [];
  const demand: Record<string, number> = {};
  const add = (sku: string, n: number) =>
    (demand[sku] = (demand[sku] ?? 0) + n);

  for (const line of lines) {
    if (line.sku) {
      const found = findVariant(catalog, line.sku);
      if (!found) throw new InputError('One of the items is no longer sold.');
      const { product, variant } = found;
      priced.push({
        key: `s:${variant.sku}`,
        type: 'item',
        sku: variant.sku,
        title: product.title,
        variantTitle: variant.title,
        image: product.image,
        quantity: line.quantity,
        unitPrice: variant.price,
        lineTotal: variant.price * line.quantity,
        discount: 0,
      });
      add(variant.sku, line.quantity);
    } else {
      const bundle = catalog.bundles.find((b) => b.slug === line.bundle);
      if (!bundle)
        throw new InputError('One of the bundles is no longer sold.');
      priced.push({
        key: `b:${bundle.slug}`,
        type: 'bundle',
        bundle: bundle.slug,
        title: bundle.title,
        variantTitle: countOf(
          catalog.lang ?? 'en',
          bundle.items.length,
          ...NOUNS.part,
        ),
        image: bundle.image,
        quantity: line.quantity,
        unitPrice: bundle.price,
        lineTotal: bundle.price * line.quantity,
        discount: 0,
        listValue: bundleListValue(catalog, bundle) * line.quantity,
      });
      for (const item of bundle.items)
        add(item.sku, item.quantity * line.quantity);
    }
  }
  return { priced, demand };
}

function checkStock(catalog: Catalog, demand: Record<string, number>) {
  for (const [sku, wanted] of Object.entries(demand)) {
    const found = findVariant(catalog, sku);
    const available = found?.variant.available;
    if (available !== undefined && wanted > available) {
      const name = found
        ? `${found.product.title} (${found.variant.title})`
        : sku;
      throw new InputError(
        available > 0
          ? `Only ${available} × ${name} left. Please lower the quantity.`
          : `${name} is out of stock.`,
      );
    }
  }
}

function applyDiscounts(
  catalog: Catalog,
  priced: PricedLine[],
  options: QuoteOptions,
): string {
  const promotions = catalog.promotions;
  const productOf = (sku: string) => findVariant(catalog, sku)?.product;

  // Multi-buy: count different products in the listed categories.
  const multiBuy = promotions.find((p) => p.kind === 'multi-buy');
  const inMultiBuy = (line: PricedLine) =>
    line.type === 'item' &&
    !!multiBuy?.categories?.includes(productOf(line.sku!)?.category ?? '');
  const distinct = new Set(
    priced.filter(inMultiBuy).map((l) => productOf(l.sku!)?.id),
  ).size;
  const multiBuyOn = !!multiBuy && distinct >= (multiBuy.minDistinct ?? 3);

  // Coupon: a code from Norbix, or a recovery code the server checked.
  const code = (options.coupon ?? '').trim().toUpperCase();
  let coupon: Promotion | undefined;
  if (code) {
    if (RECOVERY_CODE.test(code)) {
      if (!options.recoveryCodeValid)
        throw new InputError('This code does not work for this cart.');
      coupon = {
        kind: 'coupon',
        title: 'Welcome back',
        percent: RECOVERY_PERCENT,
      };
    } else {
      coupon = promotions.find((p) => p.kind === 'coupon' && p.code === code);
      if (!coupon) throw new InputError('This discount code is not valid.');
    }
  }

  let label = '';
  for (const line of priced) {
    if (line.type !== 'item') continue;
    const a = multiBuyOn && inMultiBuy(line) ? (multiBuy!.percent ?? 0) : 0;
    const b = coupon?.percent ?? 0;
    const percent = Math.max(a, b);
    if (!percent) continue;
    line.discount = Math.round((line.lineTotal * percent) / 100);
    label = a >= b ? `${multiBuy!.title} −${a}%` : `${coupon!.title} −${b}%`;
  }
  return label;
}

function addGift(
  catalog: Catalog,
  priced: PricedLine[],
  demand: Record<string, number>,
  options: QuoteOptions,
) {
  const gift = catalog.promotions.find((p) => p.kind === 'gift');
  if (!gift?.giftSku || options.giftDeclined) return;
  const goods = priced.reduce((sum, l) => sum + l.lineTotal - l.discount, 0);
  if (goods < (gift.threshold ?? Infinity)) return;
  const found = findVariant(catalog, gift.giftSku);
  if (!found) return;
  const { product, variant } = found;
  const left = (variant.available ?? Infinity) - (demand[variant.sku] ?? 0);
  if (left < 1) return; // no gift when the shelf is empty
  priced.push({
    key: `g:${variant.sku}`,
    type: 'gift',
    sku: variant.sku,
    title: product.title,
    variantTitle: `${variant.title} · ${translate(catalog.lang ?? 'en', 'free gift')}`,
    image: product.image,
    quantity: 1,
    unitPrice: 0,
    lineTotal: 0,
    discount: 0,
    listValue: variant.price,
  });
  demand[variant.sku] = (demand[variant.sku] ?? 0) + 1;
}

export function calculateQuote(
  catalog: Catalog,
  input: unknown,
  options: QuoteOptions = {},
): Quote {
  const delivery = options.delivery ?? 'locker';
  if (delivery !== 'locker' && delivery !== 'courier')
    throw new InputError('Choose a delivery method.');

  const lines = normaliseLines(input);
  const { priced, demand } = priceLines(catalog, lines);
  if (!options.allowShortStock) checkStock(catalog, demand);
  const discountLabel = applyDiscounts(catalog, priced, options);
  addGift(catalog, priced, demand, options);

  const subtotal = priced.reduce((sum, l) => sum + l.lineTotal, 0);
  const discount = priced.reduce((sum, l) => sum + l.discount, 0);
  const goods = subtotal - discount;
  const freeShippingRemaining = priced.length
    ? Math.max(0, SHIPPING.freeFrom - goods)
    : 0;
  const shipping =
    priced.length && freeShippingRemaining > 0 ? SHIPPING[delivery] : 0;

  return {
    lines: priced,
    subtotal,
    discount,
    discountLabel,
    shipping,
    total: goods + shipping,
    freeShippingRemaining,
    currency: 'EUR',
    demand,
  };
}
