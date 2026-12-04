// Small pieces every clinic page uses: coloured chips, a pet's round avatar,
// its needs as chips, and one line of a visit list.

import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CONDITION_LABEL, STATUS_LABEL, formatTime, ownerName } from '../text';
import type { Condition, Owner, Pet, Species, Visit } from '../types';

export type Tone = 'brand' | 'good' | 'warn' | 'info' | 'grey' | 'rose';

const TONES: Record<Tone, string> = {
  brand: 'bg-brand/10 text-brand',
  good: 'bg-success-bg text-success-fg',
  warn: 'bg-amber-100 text-amber-900',
  info: 'bg-info-bg text-info-fg',
  grey: 'bg-gray-100 text-gray-700',
  rose: 'bg-accent/10 text-accent',
};

export function Chip({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

const SPECIES_STYLE: Record<Species, string> = {
  dog: 'bg-brand text-white',
  cat: 'bg-accent text-white',
  rabbit: 'bg-amber-500 text-white',
};

export function PetAvatar({
  pet,
  size = 'md',
}: {
  pet: Pick<Pet, 'name' | 'species'>;
  size?: 'sm' | 'md' | 'lg';
}) {
  const box = {
    sm: 'h-7 w-7 text-xs',
    md: 'h-10 w-10 text-base',
    lg: 'h-16 w-16 text-2xl',
  }[size];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold ${box} ${SPECIES_STYLE[pet.species]}`}
      title={pet.species}
      aria-hidden
    >
      {pet.name.charAt(0)}
    </span>
  );
}

export function NeedChips({ needs }: { needs?: Condition[] }) {
  if (!needs?.length) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {needs.map((c) => (
        <Chip key={c} tone="warn">
          {CONDITION_LABEL[c]}
        </Chip>
      ))}
    </span>
  );
}

export function StatusChip({ status }: { status: Visit['status'] }) {
  const tone: Tone =
    status === 'done' ? 'good' : status === 'booked' ? 'info' : 'grey';
  return <Chip tone={tone}>{STATUS_LABEL[status]}</Chip>;
}

/** One visit in a list: time, pet, owner, reason, vet, state. */
export function VisitRow({
  visit,
  pet,
  owner,
  vetName,
}: {
  visit: Visit;
  pet?: Pet;
  owner?: Owner;
  vetName?: string;
}) {
  return (
    <Link
      to={pet ? `/pets/${pet._id}` : '#'}
      className="flex items-center gap-3 rounded-token px-3 py-2.5 hover:bg-app"
    >
      <span className="w-12 shrink-0 text-sm font-semibold tabular-nums text-fg">
        {formatTime(visit.date)}
      </span>
      {pet && <PetAvatar pet={pet} size="sm" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-fg">
          {pet?.name ?? 'A pet'}
          {owner && (
            <span className="font-normal text-fg-muted">
              {' '}
              · {ownerName(owner)}
            </span>
          )}
        </span>
        <span className="block truncate text-xs text-fg-muted">
          {visit.reason}
          {vetName ? ` · ${vetName}` : ''}
        </span>
      </span>
      <StatusChip status={visit.status} />
    </Link>
  );
}

/** A labelled value in a grid of facts. */
export function Fact({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-fg-subtle">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm text-fg">{children || '–'}</dd>
    </div>
  );
}
