// Every owner of the clinic with their pets and their offers choice; the
// reception adds a new owner here.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, TextField, Toggle } from '@/components/ui';
import { Chip, PetAvatar } from '../components/bits';
import { useNewOwnerMutation } from '../api/clinicApi';
import { useClinic } from '../hooks/useClinic';
import { useOwnerRole, usePeople } from '../hooks/usePeople';
import { ownerName } from '../text';

export function OwnersPage({ canAdd }: { canAdd: boolean }) {
  const { data } = useClinic();
  const people = usePeople();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  if (!data) return null;

  const q = query.trim().toLowerCase();
  const petsOf = (id: string) => data.pets.filter((p) => p.pet_owner === id);
  const shown = data.owners.filter((o) => {
    if (!q) return true;
    const text = [
      ownerName(o),
      o.city,
      o.email,
      ...petsOf(o._id).map((p) => p.name),
    ]
      .join(' ')
      .toLowerCase();
    return text.includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-fg">Owners</h1>
          <p className="mt-1 text-sm text-fg-muted">
            {data.owners.length} owners, {data.pets.length} pets
          </p>
        </div>
        {canAdd && !adding && (
          <Button onClick={() => setAdding(true)}>New owner</Button>
        )}
      </div>

      {adding && (
        <NewOwnerForm
          onDone={() => {
            setAdding(false);
            void people.refetch();
          }}
        />
      )}

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search an owner, a pet or a town"
        className="w-full rounded-token border border-border-token bg-surface px-3 py-2 text-sm shadow-xs focus:border-brand focus:outline-hidden"
      />

      <Card className="p-0! overflow-hidden">
        <ul className="divide-y divide-border-token">
          {shown.map((o) => {
            const person = o.login ? people.data?.[o.login] : undefined;
            return (
              <li key={o._id}>
                <Link
                  to={`/owners/${o._id}`}
                  className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-app"
                >
                  <span className="min-w-40 flex-1">
                    <span className="block text-sm font-medium text-fg">
                      {ownerName(o)}
                    </span>
                    <span className="block text-xs text-fg-muted">
                      {o.city} · {o.phone}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    {petsOf(o._id).map((p) => (
                      <span
                        key={p._id}
                        className="flex items-center gap-1 text-xs text-fg-muted"
                      >
                        <PetAvatar pet={p} size="sm" />
                        {p.name}
                      </span>
                    ))}
                  </span>
                  {person &&
                    (person.blocksOffers ? (
                      <Chip tone="grey">No offers</Chip>
                    ) : (
                      <Chip tone="good">Offers: yes</Chip>
                    ))}
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

function NewOwnerForm({ onDone }: { onDone: () => void }) {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    city: '',
    offers: false,
  });
  const [save, state] = useNewOwnerMutation();
  const ownerRole = useOwnerRole();
  const [error, setError] = useState('');
  const set =
    (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await save({ ...form, ownerRole }).unwrap();
      onDone();
    } catch (err) {
      setError(
        (err as { message?: string }).message ??
          'The owner could not be saved.',
      );
    }
  };

  return (
    <Card>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="First name"
          required
          value={form.firstName}
          onChange={set('firstName')}
        />
        <TextField
          label="Last name"
          required
          value={form.lastName}
          onChange={set('lastName')}
        />
        <TextField
          label="Email"
          type="email"
          required
          value={form.email}
          onChange={set('email')}
        />
        <TextField
          label="Mobile phone"
          required
          placeholder="+1 503 555 0100"
          value={form.phone}
          onChange={set('phone')}
        />
        <TextField label="Town" value={form.city} onChange={set('city')} />
        <div className="flex items-end">
          <Toggle
            label="Says yes to offers by text and email"
            checked={form.offers}
            onChange={(offers: boolean) => setForm({ ...form, offers })}
          />
        </div>
        {error && (
          <div className="sm:col-span-2">
            <Alert kind="error">{error}</Alert>
          </div>
        )}
        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit" disabled={state.isLoading}>
            {state.isLoading ? 'Saving…' : 'Save the owner'}
          </Button>
          <Button type="button" variant="secondary" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}
