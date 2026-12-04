// The organiser's home: the whole conference in one look. Proposals waiting
// for a decision, the schedule filling up, tickets sold.

import { Link } from 'react-router-dom';
import { Card, PageHeader, Spinner } from '@/components/ui';
import { ROUTES } from '@/routes';
import { TalkChip } from '../components/Chip';
import { EVENT } from '../event';
import {
  useSlots,
  useSpeakers,
  useTalks,
  useTickets,
} from '../hooks/useConference';
import { dayLabel } from '../rules/schedule';

export function OverviewPage({ firstName }: { firstName: string }) {
  const talks = useTalks(5_000);
  const slots = useSlots();
  const speakers = useSpeakers();
  const tickets = useTickets(5_000);
  if (talks.loading || slots.loading) return <Spinner label="Loading…" />;

  const waiting = talks.items.filter(
    (t) => t.status === 'in_review' || t.status === 'submitted',
  );
  const accepted = talks.items.filter((t) => t.status === 'accepted');
  const placed = accepted.filter((t) => t.slot);
  const paid = tickets.items.filter((t) => t.status === 'paid');

  return (
    <div>
      <PageHeader
        title={`Hi ${firstName}`}
        subtitle={`${EVENT.name} · ${dayLabel(EVENT.days[0])}–${dayLabel(EVENT.days[1])} · ${EVENT.place}`}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile
          to={ROUTES.TALKS}
          label="Proposals to review"
          value={waiting.length}
          hot={waiting.length > 0}
        />
        <Tile
          to={ROUTES.SPEAKERS}
          label="Speakers"
          value={speakers.items.length}
        />
        <Tile
          to={ROUTES.SCHEDULE}
          label="Slots filled"
          value={`${placed.length} / ${slots.items.length}`}
        />
        <Tile
          to={ROUTES.TICKETS}
          label="Tickets sold"
          value={`${paid.length} / ${EVENT.seats}`}
        />
      </div>
      <Card className="mt-6">
        <h2 className="text-base font-semibold text-fg">Waiting for you</h2>
        <ul className="mt-3 divide-y divide-border-token">
          {waiting.slice(0, 6).map((t) => (
            <li
              key={t._id}
              className="flex items-center justify-between gap-3 py-2 text-sm"
            >
              <span className="min-w-0 truncate">
                <span className="font-medium text-fg">{t.title}</span>
                <span className="text-fg-muted"> · {t.speaker_name}</span>
              </span>
              <TalkChip status={t.status} />
            </li>
          ))}
          {waiting.length === 0 && (
            <li className="py-2 text-sm text-fg-muted">Nothing waits. 🎉</li>
          )}
        </ul>
      </Card>
    </div>
  );
}

function Tile({
  to,
  label,
  value,
  hot,
}: {
  to: string;
  label: string;
  value: number | string;
  hot?: boolean;
}) {
  return (
    <Link
      to={to}
      className={`rounded-token-lg border bg-surface p-5 shadow-xs transition hover:border-brand ${
        hot ? 'border-amber-300 ring-2 ring-amber-200' : 'border-border-token'
      }`}
    >
      <div className="text-xs font-medium uppercase text-fg-subtle">
        {label}
      </div>
      <div className="mt-1 text-3xl font-semibold text-fg">{value}</div>
    </Link>
  );
}
