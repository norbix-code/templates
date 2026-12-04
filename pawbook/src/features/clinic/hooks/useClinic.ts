// What every clinic page needs, in one line: the records, lookups by id, the
// staff names, and "now" (Unix seconds).

import { useEffect, useMemo, useState } from 'react';
import { useGetUsersQuery } from '@/services/norbix';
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
  // Staff names for "Vet: Lucas van Dijk": every user of the project
  // (owners too, a small clinic); only the names are used.
  const users = useGetUsersQuery({ pageSize: 200 });

  const lookups = useMemo(() => {
    const data = clinic.data;
    const owners = new Map<string, Owner>(data?.owners.map((o) => [o._id, o]));
    const pets = new Map<string, Pet>(data?.pets.map((p) => [p._id, p]));
    const treatments = new Map<string, Treatment>(
      data?.treatments.map((t) => [t._id, t]),
    );
    const names = new Map<string, string>();
    for (const u of users.data?.list?.items ?? []) {
      const info = u.generalInfo;
      const name =
        [info?.firstName, info?.lastName].filter(Boolean).join(' ') ||
        info?.displayName;
      if (name) names.set(u.id, name);
    }
    return { owners, pets, treatments, names };
  }, [clinic.data, users.data]);

  return {
    data: clinic.data,
    isLoading: clinic.isLoading,
    error: clinic.error,
    ...lookups,
    now,
  };
}
