// One pet: the whole story in one place. Weight, allergies, needs, the next
// vaccine and visit, the visit open today (the vet adds the note and books
// the next one), every earlier visit, and the pet's records (files).

import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert, Card } from '@/components/ui';
import {
  Chip,
  Fact,
  NeedChips,
  PetAvatar,
  StatusChip,
} from '../components/bits';
import { FinishVisit } from '../components/FinishVisit';
import { Records } from '../components/Records';
import { WeightChart } from '../components/WeightChart';
import { useClinic } from '../hooks/useClinic';
import type { Can } from '../hooks/useWho';
import { birthdayKey, historyOf, nextBooked, openVisit } from '../rules/clinic';
import {
  SPECIES_LABEL,
  ageText,
  formatDate,
  formatTime,
  ownerName,
  relativeDays,
} from '../text';

export function PetPage({ userId, can }: { userId: string; can: Can }) {
  const { id = '' } = useParams();
  const { data, owners, pets, treatments, names, now } = useClinic();
  const [showAll, setShowAll] = useState(false);
  if (!data) return null;
  const pet = pets.get(id);
  if (!pet) return <Alert kind="error">This pet is not in the clinic.</Alert>;

  const owner = owners.get(pet.pet_owner);
  const history = historyOf(pet._id, data.visits).filter(
    (v) => v.status !== 'booked',
  );
  const open = openVisit(pet._id, data.visits, now);
  const next = nextBooked(pet._id, data.visits, now);
  const shown = showAll ? history : history.slice(0, 3);
  const birthdayToday = pet.birthday === birthdayKey(now);

  return (
    <div className="space-y-6">
      <div>
        {owner && (
          <Link
            to={`/owners/${owner._id}`}
            className="text-sm text-fg-muted hover:text-brand"
          >
            ← {ownerName(owner)}
          </Link>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <PetAvatar pet={pet} size="lg" />
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold text-fg">
              {pet.name}
              {birthdayToday && <Chip tone="rose">Birthday today</Chip>}
            </h1>
            <p className="text-sm text-fg-muted">
              {SPECIES_LABEL[pet.species]} · {pet.breed} · {pet.sex}
              {pet.neutered ? ', neutered' : ''} ·{' '}
              {ageText(pet.birth_date, now)} · {pet.color}
            </p>
          </div>
        </div>
      </div>

      <Card>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Fact label="Weight">
            {pet.weight_kg ? `${pet.weight_kg} kg` : ''}
          </Fact>
          <Fact label="Allergies">
            {pet.allergies?.length ? (
              <span className="flex flex-wrap gap-1">
                {pet.allergies.map((a) => (
                  <Chip key={a} tone="rose">
                    {a}
                  </Chip>
                ))}
              </span>
            ) : (
              'None known'
            )}
          </Fact>
          <Fact label="Needs">
            {pet.conditions?.length ? (
              <NeedChips needs={pet.conditions} />
            ) : (
              'Nothing special'
            )}
          </Fact>
          <Fact label="Next vaccine">
            {pet.vaccine_due
              ? `${pet.vaccine_name}, ${formatDate(pet.vaccine_due)} (${relativeDays(pet.vaccine_due, now)})`
              : ''}
          </Fact>
          <Fact label="Next visit">
            {next
              ? `${formatDate(next.date)} ${formatTime(next.date)} · ${next.reason}`
              : ''}
          </Fact>
          <Fact label="Birthday">{formatDate(pet.birth_date)}</Fact>
        </dl>
        <WeightChart visits={history} />
      </Card>

      {open && can.editVisits && (
        <FinishVisit
          key={open._id}
          visit={open}
          pet={pet}
          vetId={userId}
          vetName={names.get(open.vet ?? '') ?? ''}
          treatments={data.treatments.filter(
            (t) => !t.species?.length || t.species.includes(pet.species),
          )}
          now={now}
        />
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold text-fg">Visits</h2>
        <div className="space-y-3">
          {shown.map((v) => (
            <Card key={v._id} className="p-4!">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-fg">
                  {formatDate(v.date)} · {v.reason}
                </p>
                <StatusChip status={v.status} />
              </div>
              <p className="mt-1 text-xs text-fg-muted">
                {v.vet ? names.get(v.vet) : ''}
                {v.weight_kg ? ` · ${v.weight_kg} kg` : ''}
              </p>
              {v.notes && <p className="mt-2 text-sm text-fg">{v.notes}</p>}
              {!!v.treatments?.length && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {v.treatments.map((t) => (
                    <Chip key={t} tone="brand">
                      {treatments.get(t)?.name ?? 'Treatment'}
                    </Chip>
                  ))}
                </div>
              )}
            </Card>
          ))}
          {history.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAll(!showAll)}
              className="text-sm font-medium text-brand"
            >
              {showAll
                ? 'Show the last three'
                : `Show all ${history.length} visits`}
            </button>
          )}
          {history.length === 0 && (
            <p className="text-sm text-fg-muted">No visits yet.</p>
          )}
        </div>
      </section>

      <Records pet={pet} canUpload={can.upload} />
    </div>
  );
}
