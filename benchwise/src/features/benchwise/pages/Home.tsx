// Picks the screen for the signed-in person: Hannah (role HR) or a project
// lead. The role only picks pages; Norbix decides what each may read.

import { Alert, Spinner } from '@/components/ui';
import { useWho } from '../hooks';
import { CandidatesPage } from './CandidatesPage';
import { InterviewsPage } from './InterviewsPage';
import { ProjectsPage } from './ProjectsPage';

export type Section = 'home' | 'projects' | 'interviews';

export function Home({ section = 'home' }: { section?: Section }) {
  const who = useWho();
  if (!who) return <Spinner label="Loading…" />;
  if (who.role === 'other') {
    return (
      <Alert kind="info">
        Your login has no Benchwise role yet. Please ask Hannah to give you the
        role HR or Project lead.
      </Alert>
    );
  }
  if (section === 'interviews') return <InterviewsPage who={who} />;
  if (section === 'projects' || who.role === 'lead')
    return <ProjectsPage who={who} />;
  return <CandidatesPage firstName={who.firstName} canDecide={who.canDecide} />;
}
