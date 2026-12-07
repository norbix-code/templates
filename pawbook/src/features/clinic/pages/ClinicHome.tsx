// The clinic pages after sign-in. The sidebar links to these sections:
//   reception (Emma), demo-manager, demo-viewer: week, owners, offers
//   a vet:                                        week, owners
// What each may change follows `who.can` (hooks/useWho.ts).
// This only picks the page. What a user may read and change is decided by
// Norbix (roles and policies), not here.

import { Navigate } from 'react-router-dom';
import { Alert, Spinner } from '@/components/ui';
import { ROUTES } from '@/routes';
import { useClinic } from '../hooks/useClinic';
import { useWho } from '../hooks/useWho';
import { OffersPage } from './OffersPage';
import { OwnerPage } from './OwnerPage';
import { OwnersPage } from './OwnersPage';
import { PetPage } from './PetPage';
import { WeekPage } from './WeekPage';

export type Section = 'week' | 'owners' | 'owner' | 'pet' | 'offers';

export function ClinicHome({ section = 'week' }: { section?: Section }) {
  const who = useWho();
  const clinic = useClinic();
  if (!who) return <Spinner label="Loading…" />;
  if (who.problem) return <Alert kind="error">{who.problem}</Alert>;
  if (clinic.error) {
    return (
      <Alert kind="error">
        The clinic could not be loaded. Please reload the page.
      </Alert>
    );
  }
  if (clinic.isLoading) return <Spinner label="Loading the clinic…" />;

  const { can } = who;
  switch (section) {
    case 'owners':
      return <OwnersPage canAdd={can.addOwner} />;
    case 'owner':
      return <OwnerPage canChangeOffers={can.changeOffers} />;
    case 'pet':
      return <PetPage userId={who.userId} can={can} />;
    case 'offers':
      return who.role === 'vet' ? (
        <Navigate to={ROUTES.HOME} replace />
      ) : (
        <OffersPage canSend={can.sendOffers} />
      );
    default:
      return <WeekPage firstName={who.firstName} />;
  }
}
