// One owner: contact details, their answer to "may we send you offers?" (kept
// by Norbix as the person's marketing preferences), and their pets.

import { Link, useParams } from 'react-router-dom';
import { Alert, Card, Toggle } from '@/components/ui';
import { Chip, Fact, NeedChips, PetAvatar } from '../components/bits';
import { useSetOffersMutation } from '../api/clinicApi';
import { useClinic } from '../hooks/useClinic';
import { usePeople } from '../hooks/usePeople';
import {
  SPECIES_LABEL,
  ageText,
  formatDate,
  ownerName,
  relativeDays,
} from '../text';

export function OwnerPage({ canChangeOffers }: { canChangeOffers: boolean }) {
  const { id = '' } = useParams();
  const { data, owners, now } = useClinic();
  const people = usePeople();
  const [setOffers, saving] = useSetOffersMutation();
  if (!data) return null;
  const owner = owners.get(id);
  if (!owner)
    return <Alert kind="error">This owner is not in the clinic.</Alert>;

  const person = owner.login ? people.data?.[owner.login] : undefined;
  const pets = data.pets.filter((p) => p.pet_owner === owner._id);

  return (
    <div className="space-y-6">
      <div>
        <Link to="/owners" className="text-sm text-fg-muted hover:text-brand">
          ← Owners
        </Link>
        <h1 className="mt-1 text-2xl font-semibold text-fg">
          {ownerName(owner)}
        </h1>
        <p className="mt-1 text-sm text-fg-muted">
          Client since {formatDate(owner.client_since)} · {pets.length} pet
          {pets.length === 1 ? '' : 's'}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-5">
        <Card className="md:col-span-3">
          <dl className="grid grid-cols-2 gap-4">
            <Fact label="Mobile">{owner.phone}</Fact>
            <Fact label="Email">{owner.email}</Fact>
            <Fact label="Town">{owner.city}</Fact>
            <Fact label="Address">{owner.address}</Fact>
          </dl>
        </Card>
        <Card className="md:col-span-2">
          <h2 className="text-sm font-semibold text-fg">Messages</h2>
          <p className="mt-1 text-xs text-fg-muted">
            Reminders for vaccines and visits always go. Offers only when the
            owner said yes.
          </p>
          <div className="mt-3">
            {person ? (
              <Toggle
                label={
                  person.blocksOffers
                    ? 'Offers: no'
                    : 'Offers: yes, by text and email'
                }
                checked={!person.blocksOffers}
                disabled={!canChangeOffers || saving.isLoading}
                onChange={(yes) =>
                  void setOffers({ userId: person.id, yes })
                    .unwrap()
                    .then(() => people.refetch())
                }
              />
            ) : (
              <Chip tone="grey">No Norbix person yet</Chip>
            )}
          </div>
          <p className="mt-3 text-xs text-fg-subtle">
            Kept in Norbix as the owner&apos;s message preferences.
          </p>
        </Card>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-fg">Pets</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {pets.map((p) => (
            <Link key={p._id} to={`/pets/${p._id}`} className="block">
              <Card className="h-full p-4! transition hover:border-brand">
                <div className="flex items-start gap-3">
                  <PetAvatar pet={p} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-fg">{p.name}</p>
                    <p className="text-sm text-fg-muted">
                      {SPECIES_LABEL[p.species]} · {p.breed} ·{' '}
                      {ageText(p.birth_date, now)}
                    </p>
                    <div className="mt-2">
                      <NeedChips needs={p.conditions} />
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-3">
                      <Fact label="Vaccine due">
                        {p.vaccine_due
                          ? `${formatDate(p.vaccine_due)} (${relativeDays(p.vaccine_due, now)})`
                          : ''}
                      </Fact>
                      <Fact label="Next visit">{formatDate(p.next_visit)}</Fact>
                    </dl>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
