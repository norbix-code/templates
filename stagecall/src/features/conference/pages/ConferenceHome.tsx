// The pages after sign-in. The menu (components/layouts.tsx) links to these
// sections, by role:
//   organiser:  overview, talks, schedule, speakers, tickets, venue map
//   speaker:    your talks, schedule, venue map
//   attendee:   your ticket, schedule, venue map
// This only picks the page. What a user may read is decided by Norbix.

import { Navigate } from 'react-router-dom';
import { Alert, Spinner } from '@/components/ui';
import { ROUTES } from '@/routes';
import { useWho, type Role } from '../hooks/useWho';
import { AttendeeHomePage } from './AttendeeHomePage';
import { OverviewPage } from './OverviewPage';
import { SchedulePage } from './SchedulePage';
import { SpeakerHomePage } from './SpeakerHomePage';
import { SpeakersPage } from './SpeakersPage';
import { TalksPage } from './TalksPage';
import { TicketsPage } from './TicketsPage';
import { VenueMapPage } from './VenueMapPage';

export type Section =
  'home' | 'talks' | 'schedule' | 'speakers' | 'tickets' | 'map';

export const SECTIONS: Record<Role, Section[]> = {
  organiser: ['home', 'talks', 'schedule', 'speakers', 'tickets', 'map'],
  speaker: ['home', 'schedule', 'map'],
  attendee: ['home', 'schedule', 'map'],
};

export function ConferenceHome({ section = 'home' }: { section?: Section }) {
  const who = useWho();
  if (!who) return <Spinner label="Loading…" />;
  if (who.problem) return <Alert kind="error">{who.problem}</Alert>;
  if (!SECTIONS[who.role].includes(section))
    return <Navigate to={ROUTES.HOME} replace />;

  switch (section) {
    case 'talks':
      return <TalksPage />;
    case 'schedule':
      return (
        <SchedulePage
          role={who.role}
          userId={who.userId}
          canMove={who.can.move}
        />
      );
    case 'speakers':
      return <SpeakersPage />;
    case 'tickets':
      return <TicketsPage />;
    case 'map':
      return <VenueMapPage />;
    default:
      if (who.role === 'organiser')
        return <OverviewPage firstName={who.firstName} />;
      if (who.role === 'speaker') return <SpeakerHomePage who={who} />;
      return <AttendeeHomePage who={who} />;
  }
}
