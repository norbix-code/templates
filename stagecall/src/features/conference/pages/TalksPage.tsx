// The organiser's proposals: the ones in review on top, each with Accept /
// Decline. A decision answers the waiting "Proposal review" run; the
// workflow sets the status and emails the speaker by name.

import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Modal,
  PageHeader,
  Spinner,
} from '@/components/ui';
import { useDecideTalkMutation } from '../api/conferenceApi';
import { Chip, TalkChip } from '../components/Chip';
import {
  useOpenSlides,
  useRooms,
  useSlots,
  useStagecallConfig,
  useTalks,
} from '../hooks/useConference';
import { slotLabel } from '../rules/schedule';
import type { Talk, TalkStatus } from '../types';
import { useWho } from '../hooks/useWho';

const ORDER: TalkStatus[] = ['in_review', 'submitted', 'accepted', 'declined'];

export function TalksPage() {
  const talks = useTalks(5_000);
  const slots = useSlots();
  const rooms = useRooms();
  const config = useStagecallConfig();
  const openSlides = useOpenSlides();
  const [deciding, setDeciding] = useState<Talk | null>(null);
  const canReview = useWho()?.can.review ?? false;
  const [filter, setFilter] = useState<TalkStatus | 'all'>('all');

  if (talks.loading) return <Spinner label="Loading the proposals…" />;

  const count = (s: TalkStatus) =>
    talks.items.filter((t) => t.status === s).length;
  const shown = talks.items
    .filter((t) => filter === 'all' || t.status === filter)
    .sort(
      (a, b) =>
        ORDER.indexOf(a.status) - ORDER.indexOf(b.status) ||
        (b._meta?.createdOn ?? 0) - (a._meta?.createdOn ?? 0),
    );

  return (
    <div>
      <PageHeader
        title="Talks"
        subtitle="Every proposal. A decision emails the speaker."
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {(
          [
            ['all', `All ${talks.items.length}`],
            [
              'in_review',
              `In review ${count('in_review') + count('submitted')}`,
            ],
            ['accepted', `Accepted ${count('accepted')}`],
            ['declined', `Declined ${count('declined')}`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-full px-3 py-1 text-sm font-medium ${
              filter === key
                ? 'bg-brand text-brand-fg'
                : 'bg-surface text-fg-muted ring-1 ring-border-token'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {shown.map((talk) => {
          const slot = slots.items.find((s) => s._id === talk.slot);
          const waiting = talk.status === 'in_review';
          return (
            <Card
              key={talk._id}
              className={waiting ? 'ring-2 ring-amber-300' : ''}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <TalkChip status={talk.status} />
                    <Chip tone="brand">{talk.track}</Chip>
                    <span className="text-xs text-fg-subtle">{talk.level}</span>
                  </div>
                  <h2 className="mt-2 text-base font-semibold text-fg">
                    {talk.title}
                  </h2>
                  <p className="text-sm text-fg-muted">
                    {talk.speaker_name} · {talk.speaker_email}
                  </p>
                  <p className="mt-2 line-clamp-3 text-sm text-fg">
                    {talk.abstract}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-4 text-sm">
                    {talk.slides?.[0] && (
                      <button
                        type="button"
                        className="font-medium text-brand underline"
                        onClick={() => void openSlides(talk.slides?.[0])}
                      >
                        Slides: {talk.slides_name ?? 'open'}
                      </button>
                    )}
                    {slot && (
                      <span className="text-fg-muted">
                        In the schedule: {slotLabel(slot, rooms.items)}
                      </span>
                    )}
                    {talk.review_note && (
                      <span className="text-fg-muted">
                        Note: {talk.review_note}
                      </span>
                    )}
                  </div>
                </div>
                {waiting && canReview && (
                  <Button onClick={() => setDeciding(talk)}>Review</Button>
                )}
                {talk.status === 'submitted' && (
                  <span className="text-xs text-fg-subtle">
                    Starting the review…
                  </span>
                )}
              </div>
            </Card>
          );
        })}
        {shown.length === 0 && <Alert>No proposals here.</Alert>}
      </div>

      {deciding && (
        <DecideDialog
          talk={deciding}
          workflowId={config?.reviewWorkflowId ?? null}
          onClose={() => setDeciding(null)}
        />
      )}
    </div>
  );
}

function DecideDialog({
  talk,
  workflowId,
  onClose,
}: {
  talk: Talk;
  workflowId: string | null;
  onClose: () => void;
}) {
  const [decide, { isLoading, error }] = useDecideTalkMutation();
  const [note, setNote] = useState('');
  const first = talk.speaker_name.split(' ')[0];

  const answer = async (decision: 'approved' | 'rejected') => {
    if (!workflowId) return;
    await decide({ workflowId, talkId: talk._id, decision, note }).unwrap();
    onClose();
  };

  return (
    <Modal open onClose={onClose} title="Review this proposal">
      <div className="space-y-4">
        <div>
          <div className="font-medium text-fg">{talk.title}</div>
          <div className="text-sm text-fg-muted">{talk.speaker_name}</div>
        </div>
        <label className="block text-sm">
          <span className="font-medium text-fg">
            A line for {first} (optional)
          </span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            className="mt-1 w-full rounded-token border border-border-token px-3 py-2 text-sm"
            placeholder="Thanks for sending this!"
          />
        </label>
        <p className="text-sm text-fg-muted">
          {first} gets an email with your answer.
        </p>
        {!workflowId && (
          <Alert kind="error">REVIEW_WORKFLOW_ID is not set in .env.</Alert>
        )}
        {error && (
          <Alert kind="error">
            The answer could not be sent. Please try again.
          </Alert>
        )}
        <div className="flex justify-end gap-3">
          <Button
            variant="secondary"
            disabled={isLoading || !workflowId}
            onClick={() => void answer('rejected')}
          >
            Decline
          </Button>
          <Button
            disabled={isLoading || !workflowId}
            onClick={() => void answer('approved')}
          >
            {isLoading ? 'Sending…' : 'Accept'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
