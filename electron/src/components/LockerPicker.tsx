import { t } from '../i18n.ts';
// Choose a DPD or Omniva parcel locker: a city, then search by name or street.

import { useMemo, useState } from 'react';
import {
  findLockers,
  lockerCities,
  parcelLockers,
} from '../domain/delivery.ts';
import type { Carrier } from '../domain/types.ts';
import { Icon } from './Icon.tsx';
import { inputClass } from './ui.tsx';

export function LockerPicker({
  carrier,
  value,
  onChange,
}: {
  carrier: Carrier;
  value: string;
  onChange: (lockerId: string) => void;
}) {
  const cities = useMemo(() => lockerCities(carrier), [carrier]);
  const [city, setCity] = useState(
    cities.includes('Vilnius') ? 'Vilnius' : cities[0],
  );
  const [query, setQuery] = useState('');
  const lockers = useMemo(
    () => findLockers(carrier, city, query).slice(0, 50),
    [carrier, city, query],
  );
  const chosen = parcelLockers.find((l) => l.id === value);
  return (
    <div className="space-y-3">
      <span className="block text-sm font-medium text-ink">
        {t('Parcel locker')}
      </span>
      <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
        <select
          aria-label={t('City')}
          className={inputClass}
          value={city}
          onChange={(e) => setCity(e.target.value)}
        >
          {cities.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <div className="relative">
          <Icon
            name="search"
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle"
          />
          <input
            aria-label={t('Search lockers')}
            className={`${inputClass} pl-11`}
            placeholder={t('Shop, street or locker name')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>
      {chosen ? (
        <p className="flex items-center gap-2 rounded-token bg-tint px-4 py-3 text-sm text-ink">
          <Icon name="check" className="h-4 w-4 text-brand" />{' '}
          <strong>{chosen.name}</strong>, {chosen.address}, {chosen.city}
        </p>
      ) : null}
      <div
        className="max-h-60 overflow-auto rounded-token border border-border-token"
        role="listbox"
        aria-label={t('Parcel lockers')}
      >
        {lockers.length === 0 ? (
          <p className="p-4 text-sm text-fg-subtle">{t('No lockers match.')}</p>
        ) : null}
        {lockers.map((l) => (
          <button
            type="button"
            role="option"
            aria-selected={value === l.id}
            key={l.id}
            onClick={() => onChange(l.id)}
            className={`flex w-full items-start gap-3 border-b border-border-token px-4 py-3 text-left text-sm last:border-0 ${value === l.id ? 'bg-tint' : 'hover:bg-soft'}`}
          >
            <Icon
              name="locker"
              className="mt-0.5 h-4 w-4 shrink-0 text-fg-subtle"
            />
            <span>
              <span className="block font-medium text-ink">{l.name}</span>
              <span className="text-xs text-fg-subtle">
                {l.address}, {l.city}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
