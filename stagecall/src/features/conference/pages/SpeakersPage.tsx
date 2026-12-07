// The organiser's speakers: everyone who spoke up, with their talks, and the
// form to invite a speaker (Norbix Membership sends the invitation email).

import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Modal,
  PageHeader,
  Spinner,
  TextField,
} from '@/components/ui';
import { useInviteSpeakerMutation } from '../api/conferenceApi';
import { TalkChip } from '../components/Chip';
import { useSpeakers, useTalks } from '../hooks/useConference';
import { useWho } from '../hooks/useWho';

export function SpeakersPage() {
  const speakers = useSpeakers();
  const talks = useTalks();
  const [inviting, setInviting] = useState(false);
  const canInvite = useWho()?.can.invite ?? false;

  if (speakers.loading) return <Spinner label="Loading the speakers…" />;
  const sorted = [...speakers.items].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="Speakers"
          subtitle={`${sorted.length} speakers. Invite one, and they send their proposal themselves.`}
        />
        {canInvite && (
          <Button onClick={() => setInviting(true)}>Invite a speaker</Button>
        )}
      </div>
      <Card className="p-0">
        <ul className="divide-y divide-border-token">
          {sorted.map((sp) => {
            const theirs = talks.items.filter((t) => t.speaker === sp._id);
            return (
              <li
                key={sp._id}
                className="flex flex-wrap items-start gap-4 px-5 py-4"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/10 text-sm font-semibold text-brand">
                  {sp.name
                    .split(' ')
                    .map((p) => p[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-fg">{sp.name}</div>
                  <div className="text-sm text-fg-muted">
                    {[sp.company, sp.country].filter(Boolean).join(' · ')}
                    {sp.user ? '' : ' · invited'}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 text-sm">
                  {theirs.map((t) => (
                    <div key={t._id} className="flex items-center gap-2">
                      <span className="max-w-64 truncate text-fg-muted">
                        {t.title}
                      </span>
                      <TalkChip status={t.status} />
                    </div>
                  ))}
                  {theirs.length === 0 && (
                    <span className="text-fg-subtle">No proposal yet</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
      {inviting && <InviteDialog onClose={() => setInviting(false)} />}
    </div>
  );
}

function InviteDialog({ onClose }: { onClose: () => void }) {
  const [invite, { isLoading, error }] = useInviteSpeakerMutation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');

  const send = async () => {
    await invite({ name, email, company }).unwrap();
    onClose();
  };

  return (
    <Modal open onClose={onClose} title="Invite a speaker">
      <div className="space-y-3">
        <TextField
          label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          label="Company"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
        <p className="text-sm text-fg-muted">
          They get an email with a link to set a password and send their talk.
        </p>
        {error && <Alert kind="error">The invitation could not be sent.</Alert>}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={isLoading || !name.trim() || !email.includes('@')}
            onClick={() => void send()}
          >
            {isLoading ? 'Sending…' : 'Send invitation'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
