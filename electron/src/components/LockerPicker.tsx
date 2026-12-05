// Choose a DPD or Omniva parcel locker: pick a city, then search by name or street.

import { useMemo, useState } from 'react';
import { findLockers, lockerCities } from '../domain/delivery.ts';
import type { Carrier } from '../domain/types.ts';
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
    () => findLockers(carrier, city, query).slice(0, 60),
    [carrier, city, query],
  );
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr]">
      <select
        aria-label="City"
        className={inputClass}
        value={city}
        onChange={(e) => setCity(e.target.value)}
      >
        {cities.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <input
        aria-label="Search lockers"
        className={inputClass}
        placeholder="Search: shop, street…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div
        className="max-h-56 overflow-auto rounded-token border border-border-token sm:col-span-2"
        role="listbox"
        aria-label="Parcel lockers"
      >
        {lockers.length === 0 ? (
          <p className="p-3 text-sm text-fg-subtle">No lockers match.</p>
        ) : null}
        {lockers.map((l) => (
          <button
            type="button"
            role="option"
            aria-selected={value === l.id}
            key={l.id}
            onClick={() => onChange(l.id)}
            className={`block w-full border-b border-border-token px-3 py-2 text-left text-sm last:border-0 ${value === l.id ? 'bg-blue-50 font-medium text-brand' : 'hover:bg-slate-50'}`}
          >
            {l.name}
            <span className="block text-xs text-fg-subtle">
              {l.address}, {l.city}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
