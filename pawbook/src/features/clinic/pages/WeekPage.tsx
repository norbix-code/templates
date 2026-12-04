// The home page: today at a glance (visits, vaccines due, birthdays) and the
// clinic's week of visits, one list per day.

import { Link } from 'react-router-dom';
import { Card } from '@/components/ui';
import { Chip, PetAvatar, VisitRow } from '../components/bits';
import { useClinic } from '../hooks/useClinic';
import { DAY, birthdayKey, startOfDay, weekOfVisits } from '../rules/clinic';
import { formatDay, formatLongDay, relativeDays } from '../text';

export function WeekPage({ firstName }: { firstName: string }) {
  const { data, owners, pets, names, now } = useClinic();
  if (!data) return null;

  const today = startOfDay(now);
  const week = weekOfVisits(data.visits, now);
  const todayKey = birthdayKey(now);
  const birthdays = data.pets.filter((p) => p.birthday === todayKey);
  const vaccines = data.pets
    .filter(
      (p) =>
        p.vaccine_due &&
        p.vaccine_due >= today &&
        p.vaccine_due < today + 8 * DAY,
    )
    .sort((a, b) => (a.vaccine_due ?? 0) - (b.vaccine_due ?? 0));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-fg">
          Good day, {firstName}
        </h1>
        <p className="mt-1 text-sm text-fg-muted">{formatLongDay(now)}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-4!">
          <p className="text-xs font-medium uppercase tracking-wide text-fg-subtle">
            Visits today
          </p>
          <p className="mt-1 text-3xl font-bold text-brand">
            {week[0].visits.length}
          </p>
          <p className="text-xs text-fg-muted">
            {week.reduce((n, d) => n + d.visits.length, 0)} this week
          </p>
        </Card>
        <Card className="p-4!">
          <p className="text-xs font-medium uppercase tracking-wide text-fg-subtle">
            Vaccines due soon
          </p>
          <ul className="mt-2 space-y-1">
            {vaccines.slice(0, 4).map((p) => (
              <li
                key={p._id}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <Link
                  to={`/pets/${p._id}`}
                  className="truncate font-medium text-fg hover:text-brand"
                >
                  {p.name}
                </Link>
                <span className="text-xs text-fg-muted">
                  {relativeDays(p.vaccine_due ?? 0, now)}
                </span>
              </li>
            ))}
            {vaccines.length === 0 && (
              <li className="text-sm text-fg-muted">None this week</li>
            )}
          </ul>
          <p className="mt-2 text-xs text-fg-subtle">
            Owners get a text 7 days before.
          </p>
        </Card>
        <Card className="p-4!">
          <p className="text-xs font-medium uppercase tracking-wide text-fg-subtle">
            Birthdays today
          </p>
          <ul className="mt-2 space-y-1.5">
            {birthdays.map((p) => (
              <li key={p._id}>
                <Link
                  to={`/pets/${p._id}`}
                  className="flex items-center gap-2 text-sm font-medium text-fg hover:text-brand"
                >
                  <PetAvatar pet={p} size="sm" />
                  {p.name}
                  <Chip tone="rose">Birthday card today</Chip>
                </Link>
              </li>
            ))}
            {birthdays.length === 0 && (
              <li className="text-sm text-fg-muted">No birthdays today</li>
            )}
          </ul>
        </Card>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-fg">The week</h2>
        <div className="space-y-4">
          {week.map(({ day, visits }) => (
            <Card key={day} className="p-3!">
              <div className="flex items-center justify-between px-3 pb-1 pt-1">
                <h3 className="text-sm font-semibold text-fg">
                  {day === today
                    ? 'Today'
                    : day === today + DAY
                      ? 'Tomorrow'
                      : formatDay(day)}
                  {day <= today + DAY && (
                    <span className="ml-2 font-normal text-fg-muted">
                      {formatDay(day)}
                    </span>
                  )}
                </h3>
                <span className="text-xs text-fg-muted">
                  {visits.length} visit{visits.length === 1 ? '' : 's'}
                </span>
              </div>
              {visits.length === 0 ? (
                <p className="px-3 py-2 text-sm text-fg-subtle">
                  Nothing booked
                </p>
              ) : (
                <div className="divide-y divide-border-token">
                  {visits.map((v) => {
                    const pet = pets.get(v.pet);
                    return (
                      <VisitRow
                        key={v._id}
                        visit={v}
                        pet={pet}
                        owner={pet ? owners.get(pet.pet_owner) : undefined}
                        vetName={v.vet ? names.get(v.vet) : undefined}
                      />
                    );
                  })}
                </div>
              )}
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
