// Delivery choices: a DPD or Omniva parcel locker in Lithuania (from the
// carriers' public directories, src/data/parcel-lockers.json), or a courier to
// an address in one of the EU countries below. Booking the parcel with the
// carrier is SIMULATED in this template (see server/staff.ts).

import directory from '../data/parcel-lockers.json' with { type: 'json' };
import { InputError } from './pricing.ts';
import type {
  Carrier,
  CheckoutInput,
  DeliveryDetails,
  ParcelLocker,
} from './types.ts';

export const carrierNames: Record<Carrier, string> = {
  dpd: 'DPD',
  omniva: 'Omniva',
};

export const deliveryOptions = [
  {
    id: 'dpd-locker',
    carrier: 'dpd',
    method: 'locker',
    label: 'DPD parcel locker',
  },
  {
    id: 'omniva-locker',
    carrier: 'omniva',
    method: 'locker',
    label: 'Omniva parcel locker',
  },
  {
    id: 'dpd-courier',
    carrier: 'dpd',
    method: 'courier',
    label: 'DPD courier',
  },
  {
    id: 'omniva-courier',
    carrier: 'omniva',
    method: 'courier',
    label: 'Omniva courier',
  },
] as const;

/** Courier countries (ISO code → name). Lockers are in Lithuania only. */
export const courierCountries: Record<string, string> = {
  LT: 'Lithuania',
  LV: 'Latvia',
  EE: 'Estonia',
  PL: 'Poland',
  FI: 'Finland',
  DE: 'Germany',
  NL: 'Netherlands',
  BE: 'Belgium',
  FR: 'France',
  IE: 'Ireland',
};

export const parcelLockers = directory.lockers as ParcelLocker[];
export const lockerDirectoryUpdatedAt = directory.updatedAt;

// "Vilniaus g." should match a search for "vilniaus": drop accents, lower case.
const plain = (v: string) =>
  v.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('en').trim();

export function lockerCities(carrier: Carrier): string[] {
  const cities = parcelLockers
    .filter((l) => l.carrier === carrier)
    .map((l) => l.city);
  return [...new Set(cities)].sort((a, b) => a.localeCompare(b, 'lt'));
}

export function findLockers(
  carrier: Carrier,
  city: string,
  query = '',
): ParcelLocker[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return parcelLockers.filter(
    (l) =>
      l.carrier === carrier &&
      (!city || l.city === city) &&
      words.every((w) => plain(`${l.name} ${l.city} ${l.address}`).includes(w)),
  );
}

/**
 * Turns what the checkout form sent into a delivery the shop trusts: the
 * locker comes from the directory, never from the browser's text.
 */
export function resolveDelivery(input: CheckoutInput): DeliveryDetails {
  const carrier = input.carrier;
  if (carrier !== 'dpd' && carrier !== 'omniva')
    throw new InputError('Choose DPD or Omniva.');
  const carrierName = carrierNames[carrier];

  if (input.delivery === 'locker') {
    const locker = parcelLockers.find(
      (l) => l.id === input.lockerId && l.carrier === carrier,
    );
    if (!locker) throw new InputError(`Choose a ${carrierName} parcel locker.`);
    return {
      carrier,
      carrierName,
      method: 'locker',
      country: 'LT',
      city: locker.city,
      address: locker.address,
      postalCode: locker.postalCode,
      lockerId: locker.id,
      lockerName: locker.name,
    };
  }

  if (input.delivery !== 'courier')
    throw new InputError('Choose a delivery method.');
  const text = (v: unknown, max: number) =>
    typeof v === 'string' && v.trim().length <= max ? v.trim() : '';
  const country = text(input.customer.country, 2).toUpperCase();
  const address = text(input.customer.address, 200);
  const city = text(input.customer.city, 100);
  const postalCode = text(input.customer.postalCode, 12).toUpperCase();
  if (!courierCountries[country])
    throw new InputError('We ship by courier to the listed EU countries.');
  if (!address || !city || !/^[A-Z0-9 -]{3,10}$/.test(postalCode))
    throw new InputError('Check the street address, city and postcode.');
  return {
    carrier,
    carrierName,
    method: 'courier',
    country,
    city,
    address,
    postalCode,
  };
}
