// The organiser's tickets: seats sold, money in, and every ticket, newest
// first. Each paid ticket is also sent to the volunteers' chat by a Norbix
// webhook; the link opens that test endpoint.

import { Card, PageHeader, Spinner } from '@/components/ui';
import { TicketChip } from '../components/Chip';
import { EVENT } from '../event';
import { useStagecallConfig, useTickets } from '../hooks/useConference';

const euro = (n: number) =>
  new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(n);

export function TicketsPage() {
  const tickets = useTickets(5_000);
  const config = useStagecallConfig();
  if (tickets.loading) return <Spinner label="Loading the tickets…" />;

  const paid = tickets.items.filter((t) => t.status === 'paid');
  const sorted = [...tickets.items].sort(
    (a, b) => (b._meta?.createdOn ?? 0) - (a._meta?.createdOn ?? 0),
  );

  return (
    <div>
      <PageHeader
        title="Tickets"
        subtitle="Paid by card. Each sale goes to the volunteers' chat."
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Seats sold" value={`${paid.length} / ${EVENT.seats}`} />
        <Stat
          label="Money in"
          value={euro(paid.reduce((s, t) => s + (t.price?.value ?? 0), 0))}
        />
        <Stat
          label="Waiting for payment"
          value={String(
            tickets.items.filter((t) => t.status === 'reserved').length,
          )}
        />
      </div>
      {config?.volunteerChatUrl && (
        <p className="mb-4 text-sm text-fg-muted">
          Volunteers&apos; chat (test endpoint):{' '}
          <a
            className="font-medium text-brand underline"
            href={config.volunteerChatUrl}
            target="_blank"
            rel="noreferrer"
          >
            open
          </a>
        </p>
      )}
      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-border-token text-left text-xs uppercase text-fg-subtle">
              <th className="px-5 py-3 font-medium">Attendee</th>
              <th className="px-5 py-3 font-medium">Ticket</th>
              <th className="px-5 py-3 font-medium">Paid</th>
              <th className="px-5 py-3 font-medium">State</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-token">
            {sorted.map((t) => (
              <tr key={t._id}>
                <td className="px-5 py-3">
                  <div className="font-medium text-fg">{t.attendee_name}</div>
                  <div className="text-xs text-fg-muted">{t.email}</div>
                </td>
                <td className="px-5 py-3 text-fg-muted">
                  {t.kind} · {euro(t.price?.value ?? 0)}
                </td>
                <td className="px-5 py-3 text-fg-muted">
                  {t.paid_at
                    ? new Date(t.paid_at * 1000).toLocaleString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '–'}
                </td>
                <td className="px-5 py-3">
                  <TicketChip status={t.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-5">
      <div className="text-xs font-medium uppercase text-fg-subtle">
        {label}
      </div>
      <div className="mt-1 text-2xl font-semibold text-fg">{value}</div>
    </Card>
  );
}
