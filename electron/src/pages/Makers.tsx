import { NOUNS, t, tn } from '../i18n.ts';
// Makers: people who show what they built, start to finish.
// /makers lists the creators and their builds; /makers/:slug is one creator;
// /builds/:slug is one build: the dated build log, what they learned, what
// they printed, and every part (with alternatives) to make your own.

import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.ts';
import { BundleCard } from '../components/Cards.tsx';
import { Icon } from '../components/Icon.tsx';
import { Markdown } from '../components/Markdown.tsx';
import { PartsPanel } from '../components/PartsPanel.tsx';
import { buildParts, linesOf, linesTotal } from '../domain/parts.ts';
import { Breadcrumbs, Spinner } from '../components/ui.tsx';
import { levelLabel, money } from '../domain/format.ts';
import { PILLARS, pillarOf } from '../domain/pillars.ts';
import type {
  Build,
  BuildFile,
  BuildSummary,
  Catalog,
  Creator,
} from '../domain/types.ts';
import { useStore } from '../store.tsx';
import { PartsCollage, PostCard } from './Blog.tsx';

const AVATAR_COLOURS = [
  'bg-[#fdebd9] text-[#9a3c0c]',
  'bg-[#e6e3fb] text-[#3f2fa8]',
  'bg-[#dfe9fd] text-[#1d3fa6]',
  'bg-[#dcf3e6] text-[#17663b]',
  'bg-[#fbe3ec] text-[#9b1d4a]',
];

/** Initials on a colour picked from the name: no photos of real people. */
export function Avatar({
  creator,
  size = 'md',
}: {
  creator: Creator;
  size?: 'sm' | 'md' | 'lg';
}) {
  const initials = creator.name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const hash = [...creator.slug].reduce((n, c) => n + c.charCodeAt(0), 0);
  const box = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-14 w-14 text-lg',
    lg: 'h-24 w-24 text-3xl',
  }[size];
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full font-display font-semibold ${box} ${AVATAR_COLOURS[hash % AVATAR_COLOURS.length]}`}
    >
      {initials}
    </span>
  );
}

const creatorOf = (catalog: Catalog, slug: string) =>
  catalog.creators.find((c) => c.slug === slug);

const buildSkus = (b: BuildSummary) => [
  ...b.parts.map((p) => p.sku),
  ...b.filaments,
];

/** What the parts cost now (display only: the cart prices them again). */
const partsTotal = (catalog: Catalog, b: BuildSummary) =>
  linesTotal(linesOf(catalog, buildParts(b)));

function StatusChip({ build }: { build: BuildSummary }) {
  return build.status === 'building' ? (
    <span className="rounded-full bg-[#fff3c4] px-3 py-1 text-xs font-semibold text-[#7a5300]">
      {t('Being built')}
    </span>
  ) : (
    <span className="rounded-full bg-[#dcf3e6] px-3 py-1 text-xs font-semibold text-[#17663b]">
      {t('Finished')}
    </span>
  );
}

export function BuildCard({
  build,
  catalog,
}: {
  build: BuildSummary;
  catalog: Catalog;
}) {
  const creator = creatorOf(catalog, build.creator);
  return (
    <Link to={`/builds/${build.slug}`} className="group flex flex-col">
      <div className="transition duration-300 group-hover:-translate-y-0.5">
        <PartsCollage
          skus={buildSkus(build)}
          catalog={catalog}
          tint={pillarOf('build').tint}
          label={<StatusChip build={build} />}
        />
      </div>
      {creator ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-fg-muted">
          <Avatar creator={creator} size="sm" />
          {creator.name}
        </p>
      ) : null}
      <h3 className="mt-2 font-display text-xl font-semibold leading-snug text-ink group-hover:text-brand">
        {build.title}
      </h3>
      <p className="mt-1.5 line-clamp-2 text-sm text-fg-muted">
        {build.summary}
      </p>
      <p className="mt-2 text-xs font-medium text-fg-subtle">
        {t(levelLabel[build.level])} · {t('{n} h', { n: build.hours })} ·{' '}
        {tn(buildParts(build).length, ...NOUNS.part)} ·{' '}
        {money(partsTotal(catalog, build))}
      </p>
    </Link>
  );
}

function CreatorCard({
  creator,
  catalog,
}: {
  creator: Creator;
  catalog: Catalog;
}) {
  const n = catalog.builds.filter((b) => b.creator === creator.slug).length;
  return (
    <Link
      to={`/makers/${creator.slug}`}
      className="flex items-start gap-4 rounded-token-lg border border-border-token bg-surface p-5 transition hover:border-ink"
    >
      <Avatar creator={creator} />
      <div className="min-w-0">
        <p className="font-display text-lg font-semibold text-ink">
          {creator.name}
        </p>
        <p className="text-xs text-fg-subtle">
          {t(creator.city)}, {t(creator.country)} · {tn(n, ...NOUNS.build)}
        </p>
        <p className="mt-2 line-clamp-2 text-sm text-fg-muted">
          {creator.tagline}
        </p>
      </div>
    </Link>
  );
}

export function MakersPage() {
  const { catalog } = useStore();
  const [params, setParams] = useSearchParams();
  const status = params.get('status');
  if (!catalog) return <Spinner />;
  const builds = catalog.builds.filter((b) => !status || b.status === status);
  const chip = (active: boolean) =>
    `rounded-full border px-4 py-2 text-sm font-medium transition ${active ? 'border-ink bg-ink text-white' : 'border-border-token bg-surface text-fg hover:border-ink'}`;
  const show = (value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set('status', value);
    else next.delete('status');
    setParams(next, { replace: true });
  };
  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <Breadcrumbs items={[['Home', '/'], ['Makers']]} />
      <h1 className="text-[34px] font-semibold text-ink sm:text-[44px]">
        {t('Makers and their builds')}
      </h1>
      <p className="mt-2 max-w-2xl text-fg-muted">
        {t(
          'Real projects, start to finish: the build log, the mistakes, what they printed and every part. The designs are free to copy, and the parts are one click away.',
        )}
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {catalog.creators.map((c) => (
          <CreatorCard key={c.slug} creator={c} catalog={catalog} />
        ))}
      </div>
      <div className="mt-12 flex flex-wrap items-center gap-2">
        <h2 className="mr-4 text-2xl font-bold text-ink">{t('Builds')}</h2>
        <button className={chip(!status)} onClick={() => show(null)}>
          {t('All')}
        </button>
        <button
          className={chip(status === 'finished')}
          onClick={() => show('finished')}
        >
          {t('Finished')}
        </button>
        <button
          className={chip(status === 'building')}
          onClick={() => show('building')}
        >
          {t('Being built')}
        </button>
      </div>
      {builds.length ? (
        <div className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {builds.map((b) => (
            <BuildCard key={b.slug} build={b} catalog={catalog} />
          ))}
        </div>
      ) : (
        <p className="py-16 text-center text-fg-muted">
          {t('No builds here yet.')}
        </p>
      )}
    </div>
  );
}

export function CreatorPage() {
  const { slug = '' } = useParams();
  const { catalog } = useStore();
  if (!catalog) return <Spinner />;
  const creator = creatorOf(catalog, slug);
  if (!creator)
    return (
      <p className="py-24 text-center text-fg-muted">
        {t('This maker does not exist.')}
      </p>
    );
  const builds = catalog.builds.filter((b) => b.creator === creator.slug);
  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <Breadcrumbs
        items={[['Home', '/'], ['Makers', '/makers'], [creator.name]]}
      />
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <Avatar creator={creator} size="lg" />
        <div>
          <h1 className="text-[34px] font-semibold text-ink sm:text-[44px]">
            {creator.name}
          </h1>
          <p className="text-fg-muted">
            {t(creator.city)}, {t(creator.country)}
            {creator.since
              ? ` · ${t('making since {year}', { year: creator.since })}`
              : ''}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {PILLARS.filter((p) => creator.skills.includes(p.id)).map((p) => (
              <span
                key={p.id}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${p.chip}`}
              >
                {t(p.verb)}
              </span>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-6 max-w-3xl text-lg text-fg">{creator.bio}</p>
      <h2 className="mb-6 mt-14 text-2xl font-bold text-ink">
        {t('Builds by {name}', { name: creator.name })}
      </h2>
      <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {builds.map((b) => (
          <BuildCard key={b.slug} build={b} catalog={catalog} />
        ))}
      </div>
    </div>
  );
}

const FILE_KIND: Record<BuildFile['kind'], string> = {
  print: 'Print file (STL)',
  code: 'Code',
  pins: 'Pin table',
  licence: 'Licence (MIT)',
};

const size = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : `${Math.round(bytes / 102.4) / 10} KB`;

/** The build's print files, code and pin table: free to download and copy. */
function BuildFiles({ build }: { build: Build }) {
  return (
    <section className="mt-12 max-w-[720px]">
      <h2 className="mb-2 text-xl font-bold text-ink">
        {t('Files to make your own')}
      </h2>
      <p className="mb-5 text-fg-muted">
        {t(
          'Free to download and copy (MIT licence). The code was not tested on hardware: check pins, values and sizes first.',
        )}
      </p>
      {build.filesNote ? <Markdown source={build.filesNote} /> : null}
      <ul className="mt-6 divide-y divide-border-token rounded-token-lg border border-border-token bg-surface">
        {build.files.map((f) => (
          <li key={f.name} className="flex items-center gap-3 px-4 py-3">
            <Icon name="download" className="h-5 w-5 shrink-0 text-brand" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-sm text-ink">{f.name}</p>
              <p className="text-xs text-fg-subtle">
                {t(FILE_KIND[f.kind])} · {size(f.bytes)}
              </p>
            </div>
            <a
              href={`/api/builds/${build.slug}/files/${f.name}`}
              download={f.name}
              className="shrink-0 rounded-full border border-border-token px-4 py-1.5 text-sm font-semibold text-ink hover:border-ink"
            >
              {t('Download')}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-fg-subtle">
        {t(label)}
      </dt>
      <dd className="mt-0.5 break-words font-semibold text-ink">{value}</dd>
    </div>
  );
}

export function BuildPage() {
  const { slug = '' } = useParams();
  const { catalog, lang } = useStore();
  const [build, setBuild] = useState<Build | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    api<Build>(`/api/builds/${slug}`)
      .then((b) => live && setBuild(b))
      .catch(() => live && setBuild(null));
    return () => {
      live = false;
    };
  }, [slug, lang]);
  if (!catalog || build === undefined) return <Spinner />;
  if (!build)
    return (
      <p className="py-24 text-center text-fg-muted">
        {t('This build does not exist.')}
      </p>
    );
  const creator = creatorOf(catalog, build.creator);
  const bundle = build.bundle
    ? catalog.bundles.find((b) => b.slug === build.bundle)
    : undefined;
  const posts = catalog.posts.filter((p) => build.posts.includes(p.slug));
  const more = catalog.builds
    .filter((b) => b.slug !== build.slug)
    .sort(
      (a, b) =>
        Number(b.creator === build.creator) -
        Number(a.creator === build.creator),
    )
    .slice(0, 3);
  // Filament is a part too: one spool each.
  const parts = buildParts(build);
  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <Breadcrumbs
        items={[
          ['Home', '/'],
          ['Makers', '/makers'],
          ...(creator
            ? [[creator.name, `/makers/${creator.slug}`] as [string, string]]
            : []),
          [build.title],
        ]}
      />
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_380px]">
        <article className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <StatusChip build={build} />
            {creator ? (
              <Link
                to={`/makers/${creator.slug}`}
                className="flex items-center gap-2 text-sm font-medium text-ink hover:text-brand"
              >
                <Avatar creator={creator} size="sm" />
                {creator.name} · {t(creator.city)}
              </Link>
            ) : null}
          </div>
          <h1 className="mt-4 max-w-3xl text-[32px] font-semibold leading-tight text-ink sm:text-[44px]">
            {build.title}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-fg-muted">
            {build.summary}
          </p>
          <dl className="mt-6 grid max-w-2xl grid-cols-2 gap-4 rounded-token-lg bg-soft p-5 sm:grid-cols-4">
            <Fact label="Level" value={t(levelLabel[build.level])} />
            <Fact label="Time spent" value={t('{n} h', { n: build.hours })} />
            <Fact
              label="Printing"
              value={
                build.printGrams
                  ? `${t('{n} h', { n: build.printHours })} · ${build.printGrams} g`
                  : '—'
              }
            />
            <Fact
              label={build.status === 'building' ? 'Started' : 'Built'}
              value={
                build.finished
                  ? `${build.started} – ${build.finished}`
                  : build.started
              }
            />
          </dl>
          <div className="mt-8">
            <PartsCollage
              skus={buildSkus(build)}
              catalog={catalog}
              tint={pillarOf('build').tint}
              tall
            />
          </div>
          <h2 className="mt-12 text-2xl font-bold text-ink">
            {t('Build log')}
          </h2>
          <div className="mt-6 max-w-[720px]">
            <Markdown source={build.story} log />
          </div>
          {build.lessons ? (
            <section className="mt-12 max-w-[720px] rounded-token-lg bg-info-bg p-6">
              <h2 className="mb-4 text-xl font-bold text-ink">
                {t('What I learned')}
              </h2>
              <Markdown source={build.lessons} />
            </section>
          ) : null}
          {build.printed ? (
            <section className="mt-12 max-w-[720px]">
              <h2 className="mb-4 text-xl font-bold text-ink">
                {t('What I printed')}
              </h2>
              <Markdown source={build.printed} />
            </section>
          ) : null}
          {build.files.length ? <BuildFiles build={build} /> : null}
        </article>
        <aside className="min-w-0 space-y-6 lg:sticky lg:top-28 lg:self-start">
          <PartsPanel
            catalog={catalog}
            parts={parts}
            title="Make your own: the parts"
          />
          {build.notSold ? (
            <div className="rounded-token-lg border border-dashed border-border-token p-5 text-sm">
              <h3 className="mb-2 font-semibold text-ink">
                {t('Also needed, not sold here')}
              </h3>
              <div className="[&>div]:space-y-2 [&>div]:text-[15px]">
                <Markdown source={build.notSold} />
              </div>
            </div>
          ) : null}
          {bundle ? (
            <div>
              <p className="eyebrow mb-3">{t('Or take the bundle')}</p>
              <BundleCard bundle={bundle} catalog={catalog} />
            </div>
          ) : null}
        </aside>
      </div>
      {posts.length ? (
        <section className="mt-20">
          <h2 className="mb-6 text-2xl font-bold text-ink">
            {t('Learn the skills first')}
          </h2>
          <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => (
              <PostCard key={p.slug} post={p} catalog={catalog} />
            ))}
          </div>
        </section>
      ) : null}
      {more.length ? (
        <section className="mt-20">
          <h2 className="mb-6 text-2xl font-bold text-ink">
            {t('More builds')}
          </h2>
          <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((b) => (
              <BuildCard key={b.slug} build={b} catalog={catalog} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
