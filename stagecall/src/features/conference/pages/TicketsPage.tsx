// The organiser's tickets: seats sold, money in, and every ticket, newest
// first. Each paid ticket is also sent to the volunteers' chat by a Norbix
// webhook; the link opens that test endpoint.

import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  PageHeader,
  Spinner,
  TextField,
} from '@/components/ui';
import { useBuyTicketMutation } from '../api/conferenceApi';
import { DemoPaymentNote } from '../components/DemoPaymentNote';
import { TICKET_KIND, TICKET_PRICE_EUR } from '../event';
import { useWho } from '../hooks/useWho';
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
  const who = useWho();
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
      {who?.can.sell && config?.payments === 'imitated' && (
        <SellTicket userId={who.userId} />
      )}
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

/**
 * The live demo's desk sale (the demo manager): the imitated purchase, the
 * same call an attendee's "Buy ticket" makes. The ticket is paid at once and
 * the volunteers' chat hears about it.
 */
function SellTicket({ userId }: { userId: string }) {
  const [buyTicket, { isLoading, error, data, reset }] = useBuyTicketMutation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');

  const sell = async () => {
    reset();
    await buyTicket({
      userId,
      attendee: { name, email, company },
      kind: TICKET_KIND,
      priceEur: TICKET_PRICE_EUR,
      deskSale: true,
      imitate: true,
    }).unwrap();
    setName('');
    setEmail('');
    setCompany('');
  };

  return (
    <Card className="mb-6">
      <h2 className="text-base font-semibold text-fg">
        Sell a ticket · {TICKET_KIND} · €{TICKET_PRICE_EUR}
      </h2>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <TextField
          label="Name on the badge"
          name="sell-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          label="Email"
          name="sell-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          label="Company"
          name="sell-company"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
      </div>
      <div className="mt-4">
        <Button
          disabled={isLoading || !name.trim() || !email.includes('@')}
          onClick={() => void sell()}
        >
          {isLoading ? 'One moment…' : 'Buy ticket'}
        </Button>
        <DemoPaymentNote />
      </div>
      {data?.paid && (
        <div className="mt-3">
          <Alert kind="success">
            Paid. The volunteers&apos; chat hears about it in a moment.
          </Alert>
        </div>
      )}
      {error && (
        <div className="mt-3">
          <Alert kind="error">
            The ticket could not be sold. Please try again.
          </Alert>
        </div>
      )}
    </Card>
  );
}
