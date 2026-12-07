// An attendee's own page: buy the ticket (card, Stripe test mode), see it
// paid, and the room plan (the talks they starred on the schedule).

import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  PageHeader,
  Spinner,
  TextField,
} from '@/components/ui';
import { ROUTES } from '@/routes';
import { useBuyTicketMutation } from '../api/conferenceApi';
import { DemoPaymentNote } from '../components/DemoPaymentNote';
import { TicketChip } from '../components/Chip';
import { EVENT, TICKET_KIND, TICKET_PRICE_EUR } from '../event';
import {
  useOwnAttendee,
  useOwnTickets,
  useRooms,
  useSlots,
  useStagecallConfig,
  useTalks,
} from '../hooks/useConference';
import type { Who } from '../hooks/useWho';
import { clashes, dayLabel, planLines } from '../rules/schedule';

/** The Stripe Payment Link with this ticket as its reference. */
export function paymentUrl(
  link: string,
  ticketId: string,
  email: string,
): string {
  const url = new URL(link);
  url.searchParams.set('client_reference_id', ticketId);
  if (email) url.searchParams.set('prefilled_email', email);
  return url.toString();
}

export function AttendeeHomePage({ who }: { who: Who }) {
  const tickets = useOwnTickets();
  const attendee = useOwnAttendee();
  if (tickets.loading || attendee.loading) return <Spinner label="Loading…" />;

  const ticket =
    tickets.items.find((t) => t.status === 'paid') ?? tickets.items[0] ?? null;

  return (
    <div>
      <PageHeader
        title={`Hi ${who.firstName}`}
        subtitle={`${EVENT.name} · ${dayLabel(EVENT.days[0])}–${dayLabel(EVENT.days[1])} · ${EVENT.place}`}
      />
      {ticket ? (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm text-fg-muted">Your ticket</div>
              <div className="text-lg font-semibold text-fg">
                {ticket.kind} · €{ticket.price?.value}
              </div>
              <div className="text-sm text-fg-muted">
                {ticket.attendee_name}
              </div>
            </div>
            <TicketChip status={ticket.status} />
          </div>
          {ticket.status === 'reserved' && (
            <PayButton ticketId={ticket._id} email={ticket.email} />
          )}
        </Card>
      ) : (
        <BuyTicket who={who} attendeeId={attendee.items[0]?._id} />
      )}
      <RoomPlan
        plan={attendee.items[0]?.plan}
        hasTicket={ticket?.status === 'paid'}
      />
    </div>
  );
}

function PayButton({ ticketId, email }: { ticketId: string; email: string }) {
  const config = useStagecallConfig();
  if (!config?.ticketPaymentLink) {
    return (
      <div className="mt-4">
        <Alert>
          Card payment is not switched on yet (no Stripe test Payment Link in
          .env). The ticket is reserved.
        </Alert>
      </div>
    );
  }
  return (
    <div className="mt-4">
      <Button
        onClick={() => {
          window.location.href = paymentUrl(
            config.ticketPaymentLink!,
            ticketId,
            email,
          );
        }}
      >
        Pay by card
      </Button>
    </div>
  );
}

function BuyTicket({ who, attendeeId }: { who: Who; attendeeId?: string }) {
  const config = useStagecallConfig();
  const [buyTicket, { isLoading, error }] = useBuyTicketMutation();
  const imitate = config?.payments === 'imitated';
  const [name, setName] = useState(who.fullName);
  const [email, setEmail] = useState(who.email);
  const [company, setCompany] = useState('');

  const buy = async () => {
    const { ticketId, paid } = await buyTicket({
      userId: who.userId,
      attendee: { _id: attendeeId, name, email, company },
      kind: TICKET_KIND,
      priceEur: TICKET_PRICE_EUR,
      imitate,
    }).unwrap();
    if (!paid && config?.ticketPaymentLink) {
      window.location.href = paymentUrl(
        config.ticketPaymentLink,
        ticketId,
        email,
      );
    }
  };

  return (
    <Card>
      <h2 className="text-lg font-semibold text-fg">
        {TICKET_KIND} · €{TICKET_PRICE_EUR}
      </h2>
      <p className="mt-1 text-sm text-fg-muted">
        Both days, every talk, lunch and coffee. Paid by card.
      </p>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <TextField
          label="Name on the badge"
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          label="Email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          label="Company"
          name="company"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
      </div>
      {error && (
        <div className="mt-3">
          <Alert kind="error">
            The ticket could not be reserved. Please try again.
          </Alert>
        </div>
      )}
      <div className="mt-4">
        <Button
          disabled={isLoading || !name.trim() || !email.includes('@')}
          onClick={() => void buy()}
        >
          {isLoading
            ? 'One moment…'
            : imitate
              ? 'Buy ticket'
              : config?.ticketPaymentLink
                ? 'Buy and pay by card'
                : 'Reserve a ticket'}
        </Button>
        {imitate && <DemoPaymentNote />}
      </div>
    </Card>
  );
}

function RoomPlan({
  plan,
  hasTicket,
}: {
  plan?: string[];
  hasTicket: boolean;
}) {
  const talks = useTalks();
  const slots = useSlots();
  const rooms = useRooms();
  const lines = planLines(plan, talks.items, slots.items, rooms.items);
  const clash = clashes(lines);

  return (
    <Card className="mt-6">
      <h2 className="text-lg font-semibold text-fg">Your room plan</h2>
      <p className="mt-1 text-sm text-fg-muted">
        Star talks on the{' '}
        <Link className="text-brand underline" to={ROUTES.SCHEDULE}>
          schedule
        </Link>
        .{hasTicket && ' The day before, you get this plan by email.'}
      </p>
      {clash.length > 0 && (
        <div className="mt-3">
          <Alert kind="error">
            Two of your talks are at the same time: “{clash[0][0].talk.title}”
            and “{clash[0][1].talk.title}”.
          </Alert>
        </div>
      )}
      <ul className="mt-4 divide-y divide-border-token">
        {lines.map((l) => (
          <li key={l.talk._id} className="flex flex-wrap gap-x-4 py-2 text-sm">
            <span className="w-32 text-fg-muted">
              {dayLabel(l.slot.day)} {l.slot.starts}
            </span>
            <span className="w-32 font-medium text-brand">{l.room?.name}</span>
            <span className="flex-1 text-fg">
              {l.talk.title}{' '}
              <span className="text-fg-muted">· {l.talk.speaker_name}</span>
            </span>
          </li>
        ))}
        {lines.length === 0 && (
          <li className="py-2 text-sm text-fg-muted">No talks starred yet.</li>
        )}
      </ul>
    </Card>
  );
}
