// What every clinic page needs, in one line: the records, lookups by id, the
// staff names, and "now" (Unix seconds).

import { useEffect, useMemo, useState } from 'react';
import { useGetPeopleQuery } from '@/services/portalApi';
import { useClinicQuery } from '../api/clinicApi';
import type { Owner, Pet, Treatment } from '../types';

/** Now as Unix seconds, moved on once a minute. */
function useNow(): number {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function useClinic() {
  const now = useNow();
  const clinic = useClinicQuery(undefined, { pollingInterval: 30_000 });
  // Staff names for "Vet: Lucas van Dijk", from the app's server route
  // (app/api/people): no login needs the right to list every user.
  const people = useGetPeopleQuery();

  const lookups = useMemo(() => {
    const data = clinic.data;
    const owners = new Map<string, Owner>(data?.owners.map((o) => [o._id, o]));
    const pets = new Map<string, Pet>(data?.pets.map((p) => [p._id, p]));
    const treatments = new Map<string, Treatment>(
      data?.treatments.map((t) => [t._id, t]),
    );
    const names = new Map<string, string>(
      people.data?.people.map((p) => [p.id, p.name]),
    );
    return { owners, pets, treatments, names };
  }, [clinic.data, people.data]);

  return {
    data: clinic.data,
    isLoading: clinic.isLoading,
    error: clinic.error,
    ...lookups,
    now,
  };
}
