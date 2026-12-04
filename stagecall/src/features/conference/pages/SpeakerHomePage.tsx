// A speaker's own page: their proposals with the state of each, the slides,
// where an accepted talk is in the schedule, and the form for a new proposal.

import { useRef, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  PageHeader,
  Select,
  Spinner,
  TextField,
} from '@/components/ui';
import {
  useReplaceSlidesMutation,
  useSendProposalMutation,
} from '../api/conferenceApi';
import { Chip, TalkChip } from '../components/Chip';
import { EVENT, LEVELS, TRACKS } from '../event';
import {
  useOpenSlides,
  useOwnSpeaker,
  useOwnTalks,
  useRooms,
  useSlots,
  useStagecallConfig,
} from '../hooks/useConference';
import type { Who } from '../hooks/useWho';
import { slotLabel } from '../rules/schedule';
import type { Talk } from '../types';

export function SpeakerHomePage({ who }: { who: Who }) {
  const talks = useOwnTalks();
  const speaker = useOwnSpeaker();
  const [writing, setWriting] = useState(false);

  if (talks.loading || speaker.loading) return <Spinner label="Loading…" />;
  const mine = [...talks.items].sort(
    (a, b) => (b._meta?.createdOn ?? 0) - (a._meta?.createdOn ?? 0),
  );

  return (
    <div>
      <PageHeader
        title={`Hi ${who.firstName}`}
        subtitle={`Your talks for ${EVENT.name}, ${EVENT.place}.`}
      />
      <div className="space-y-3">
        {mine.map((talk) => (
          <OwnTalk key={talk._id} talk={talk} userId={who.userId} />
        ))}
      </div>

      {mine.length === 0 || writing ? (
        <ProposalForm
          who={who}
          speakerId={speaker.items[0]?._id}
          defaults={speaker.items[0]}
          onSent={() => setWriting(false)}
        />
      ) : (
        <div className="mt-6">
          <Button variant="secondary" onClick={() => setWriting(true)}>
            Propose another talk
          </Button>
        </div>
      )}
    </div>
  );
}

function OwnTalk({ talk, userId }: { talk: Talk; userId: string }) {
  const slots = useSlots();
  const rooms = useRooms();
  const config = useStagecallConfig();
  const openSlides = useOpenSlides();
  const [replace, { isLoading, error }] = useReplaceSlidesMutation();
  const input = useRef<HTMLInputElement>(null);
  const slot = slots.items.find((s) => s._id === talk.slot);

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <TalkChip status={talk.status} />
        <Chip tone="brand">{talk.track}</Chip>
      </div>
      <h2 className="mt-2 text-lg font-semibold text-fg">{talk.title}</h2>
      <p className="mt-1 text-sm text-fg-muted">{talk.abstract}</p>

      {talk.status === 'accepted' && (
        <p className="mt-3 text-sm font-medium text-fg">
          {slot
            ? `On stage: ${slotLabel(slot, rooms.items)}`
            : 'Accepted. Your time and room follow soon, by email.'}
        </p>
      )}
      {(talk.status === 'submitted' || talk.status === 'in_review') && (
        <p className="mt-3 text-sm text-fg-muted">
          The organisers are reading it. You get an email with their answer.
        </p>
      )}
      {talk.review_note && (
        <p className="mt-2 text-sm text-fg-muted">
          From the organisers: {talk.review_note}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        {talk.slides?.[0] ? (
          <button
            type="button"
            className="font-medium text-brand underline"
            onClick={() => void openSlides(talk.slides?.[0])}
          >
            Slides: {talk.slides_name ?? 'open'}
          </button>
        ) : (
          <span className="text-fg-muted">No slides yet.</span>
        )}
        <input
          ref={input}
          type="file"
          accept=".pdf,.pptx,.key"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && config?.filesIntegrationId) {
              void replace({
                talkId: talk._id,
                userId,
                filesIntegrationId: config.filesIntegrationId,
                slides: file,
              });
            }
            e.target.value = '';
          }}
        />
        <Button
          variant="secondary"
          disabled={isLoading || !config?.filesIntegrationId}
          onClick={() => input.current?.click()}
        >
          {isLoading
            ? 'Uploading…'
            : talk.slides?.[0]
              ? 'New slides'
              : 'Add slides'}
        </Button>
      </div>
      {error && (
        <div className="mt-3">
          <Alert kind="error">
            {(error as Error).message ?? 'The upload failed.'}
          </Alert>
        </div>
      )}
    </Card>
  );
}

function ProposalForm({
  who,
  speakerId,
  defaults,
  onSent,
}: {
  who: Who;
  speakerId?: string;
  defaults?: {
    name?: string;
    email?: string;
    company?: string;
    country?: string;
    bio?: string;
  };
  onSent: () => void;
}) {
  const config = useStagecallConfig();
  const [send, { isLoading, error }] = useSendProposalMutation();
  const [title, setTitle] = useState('');
  const [abstract, setAbstract] = useState('');
  const [track, setTrack] = useState<string>(TRACKS[0]);
  const [level, setLevel] = useState<(typeof LEVELS)[number]>('Intermediate');
  const [company, setCompany] = useState(defaults?.company ?? '');
  const [country, setCountry] = useState(defaults?.country ?? '');
  const [bio, setBio] = useState(defaults?.bio ?? '');
  const [slides, setSlides] = useState<File | null>(null);

  const ready = title.trim().length > 3 && abstract.trim().length > 20;

  const submit = async () => {
    if (!config?.filesIntegrationId) return;
    await send({
      userId: who.userId,
      filesIntegrationId: config.filesIntegrationId,
      speaker: {
        _id: speakerId,
        name: defaults?.name || who.fullName,
        email: defaults?.email || who.email,
        company,
        country,
        bio,
      },
      talk: { title, abstract, track, level },
      slides,
    }).unwrap();
    setTitle('');
    setAbstract('');
    setSlides(null);
    onSent();
  };

  return (
    <Card className="mt-6">
      <h2 className="mb-4 text-lg font-semibold text-fg">Propose a talk</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <TextField
            label="Title"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <label className="block text-sm md:col-span-2">
          <span className="font-medium text-fg">What is it about?</span>
          <textarea
            name="abstract"
            value={abstract}
            onChange={(e) => setAbstract(e.target.value)}
            rows={4}
            className="mt-1 w-full rounded-token border border-border-token px-3 py-2 text-sm"
          />
        </label>
        <Select
          label="Track"
          value={track}
          onChange={setTrack}
          options={TRACKS.map((t) => ({ value: t, label: t }))}
        />
        <Select
          label="Level"
          value={level}
          onChange={setLevel}
          options={LEVELS.map((l) => ({ value: l, label: l }))}
        />
        <TextField
          label="Company"
          name="company"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
        <TextField
          label="Country"
          name="country"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
        />
        <label className="block text-sm md:col-span-2">
          <span className="font-medium text-fg">A few lines about you</span>
          <textarea
            name="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-token border border-border-token px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-sm md:col-span-2">
          <span className="font-medium text-fg">
            Slides (optional, PDF / PPTX / Keynote)
          </span>
          <input
            type="file"
            name="slides"
            accept=".pdf,.pptx,.key"
            onChange={(e) => setSlides(e.target.files?.[0] ?? null)}
            className="mt-1 block text-sm"
          />
        </label>
      </div>
      {error && (
        <div className="mt-4">
          <Alert kind="error">
            {(error as Error).message ?? 'The proposal could not be sent.'}
          </Alert>
        </div>
      )}
      <div className="mt-5">
        <Button
          disabled={!ready || isLoading || !config?.filesIntegrationId}
          onClick={() => void submit()}
        >
          {isLoading ? 'Sending…' : 'Send the proposal'}
        </Button>
      </div>
    </Card>
  );
}
