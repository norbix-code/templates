// The visit open today: the vet writes one note, the weight and what was
// given, and books the next visit. Saving makes the visit "done", adds the
// booked one, and moves the pet's next vaccine date when a vaccine was given.

import { useState } from 'react';
import { Alert, Button, Card, TextField } from '@/components/ui';
import { useFinishVisitMutation } from '../api/clinicApi';
import { DAY, nextVaccine, startOfDay } from '../rules/clinic';
import { formatDate, formatTime } from '../text';
import type { Pet, Treatment, Visit } from '../types';

const isoDay = (seconds: number) =>
  new Date(seconds * 1000).toISOString().slice(0, 10);

/** "2026-12-16" and "10:30" → Unix seconds (UTC, the clinic's time). */
function toSeconds(day: string, time: string): number | null {
  const [y, m, d] = day.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  if (!y || !m || !d) return null;
  return Date.UTC(y, m - 1, d, hh || 0, mm || 0) / 1000;
}

const QUICK = [
  { label: '2 weeks', days: 14 },
  { label: '1 month', days: 30 },
  { label: '6 months', days: 182 },
];

export function FinishVisit({
  visit,
  pet,
  vetId,
  vetName,
  treatments,
  now,
}: {
  visit: Visit;
  pet: Pet;
  vetId: string;
  vetName: string;
  treatments: Treatment[];
  now: number;
}) {
  const [notes, setNotes] = useState('');
  const [weight, setWeight] = useState(
    pet.weight_kg ? String(pet.weight_kg) : '',
  );
  const [given, setGiven] = useState<string[]>([]);
  const [book, setBook] = useState(true);
  const [nextDay, setNextDay] = useState(isoDay(startOfDay(now) + 14 * DAY));
  const [nextTime, setNextTime] = useState('10:00');
  const [nextReason, setNextReason] = useState('Follow-up check');
  const [finish, state] = useFinishVisitMutation();
  const [error, setError] = useState('');

  const chosen = treatments.filter((t) => given.includes(t._id));
  const vaccine = nextVaccine(visit.date, chosen);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const date = toSeconds(nextDay, nextTime);
    if (book && (!date || date <= now)) {
      setError('Choose a day after today for the next visit.');
      return;
    }
    try {
      await finish({
        visit,
        pet,
        vetId,
        notes: notes.trim(),
        weightKg: weight ? Number(weight) : null,
        given: chosen,
        next:
          book && date
            ? { date, reason: nextReason.trim() || 'Check-up' }
            : null,
      }).unwrap();
    } catch (err) {
      setError(
        (err as { message?: string }).message ??
          'The visit could not be saved.',
      );
    }
  };

  return (
    <Card className="border-brand! ring-1 ring-brand/30">
      <form onSubmit={save} className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-fg">
            Visit today, {formatTime(visit.date)}: {visit.reason}
          </h2>
          <p className="text-sm text-fg-muted">{vetName}</p>
        </div>

        <label className="block">
          <span className="text-sm font-medium text-fg">Vet&apos;s note</span>
          <textarea
            required
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="What you found and what the owner should do"
            className="mt-1 w-full rounded-token border border-border-token bg-surface px-3 py-2 text-sm shadow-xs focus:border-brand focus:outline-hidden"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            label="Weight (kg)"
            name="weight_kg"
            type="number"
            step="0.1"
            min="0"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-fg">Given today</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {treatments.map((t) => {
              const on = given.includes(t._id);
              return (
                <button
                  key={t._id}
                  type="button"
                  onClick={() =>
                    setGiven(
                      on ? given.filter((g) => g !== t._id) : [...given, t._id],
                    )
                  }
                  className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
                    on
                      ? 'bg-brand text-white ring-brand'
                      : 'bg-surface text-fg-muted ring-border-token hover:bg-app'
                  }`}
                  aria-pressed={on}
                >
                  {t.name}
                </button>
              );
            })}
          </div>
          {vaccine && (
            <p className="mt-2 text-xs text-fg-muted">
              Next {vaccine.name}: {formatDate(vaccine.due)}. The owner gets a
              text 7 days before.
            </p>
          )}
        </fieldset>

        <fieldset className="rounded-token bg-app p-4">
          <label className="flex items-center gap-2 text-sm font-medium text-fg">
            <input
              type="checkbox"
              checked={book}
              onChange={(e) => setBook(e.target.checked)}
            />
            Book the next visit
          </label>
          {book && (
            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap gap-2">
                {QUICK.map((q) => (
                  <button
                    key={q.days}
                    type="button"
                    onClick={() =>
                      setNextDay(isoDay(startOfDay(now) + q.days * DAY))
                    }
                    className="rounded-full bg-surface px-3 py-1 text-xs font-medium text-fg-muted ring-1 ring-inset ring-border-token hover:bg-white"
                  >
                    In {q.label}
                  </button>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <TextField
                  label="Day"
                  name="next_day"
                  type="date"
                  value={nextDay}
                  onChange={(e) => setNextDay(e.target.value)}
                />
                <TextField
                  label="Time"
                  name="next_time"
                  type="time"
                  step="900"
                  value={nextTime}
                  onChange={(e) => setNextTime(e.target.value)}
                />
                <TextField
                  label="Reason"
                  name="next_reason"
                  value={nextReason}
                  onChange={(e) => setNextReason(e.target.value)}
                />
              </div>
              <p className="text-xs text-fg-muted">
                The owner gets a text the day before.
              </p>
            </div>
          )}
        </fieldset>

        {error && <Alert kind="error">{error}</Alert>}
        <Button type="submit" disabled={state.isLoading}>
          {state.isLoading
            ? 'Saving…'
            : book
              ? 'Save the note and book'
              : 'Save the note'}
        </Button>
      </form>
    </Card>
  );
}
