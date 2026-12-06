import { t } from '../i18n.ts';
// The home page of a shop about making things: a hero with this week's
// project, the three paths (learn to solder, 3D print, build projects), the
// newest guides, bundles by goal (image and text taking turns), a trust bar,
// how it works, popular products by path, and the monthly box.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductCard } from '../components/Cards.tsx';
import { Icon } from '../components/Icon.tsx';
import { TrustBar } from '../components/Layout.tsx';
import { Spinner } from '../components/ui.tsx';
import { levelLabel, money } from '../domain/format.ts';
import { PILLARS, pillarsOnSale } from '../domain/pillars.ts';
import { findVariant } from '../domain/pricing.ts';
import type { Pillar } from '../domain/types.ts';
import { PostCard, PostCover } from './Blog.tsx';
import { BuildCard } from './Makers.tsx';
import { useStore } from '../store.tsx';

const PILLAR_PRODUCT: Record<Pillar, string> = {
  solder: 'pine64-pinecil-v2',
  print: 'bambu-lab-a1-mini',
  build: 'espressif-esp32-s3-devkitc-1',
};

const STEPS = [
  [
    'bolt',
    'Learn to solder',
    'Start with a practice board, then a kit that becomes a radio, a dice or a clock. One evening each.',
  ],
  [
    'box',
    'Print the parts',
    'A case, a bracket, a strap: a 3D printer turns a bare board into a thing you can use.',
  ],
  [
    'chip',
    'Build the project',
    'Follow a guide for the garden, the garage, the sauna or your wrist. Its parts list goes to the cart in one click.',
  ],
];

export function Home() {
  const { catalog, add } = useStore();
  const [tab, setTab] = useState('');
  if (!catalog) return <Spinner />;
  const pillars = pillarsOnSale(catalog.categories);
  const pillarCats = (id: string) =>
    (PILLARS.find((p) => p.id === id)?.categories ?? []) as string[];
  const popular = catalog.products
    .filter((p) =>
      tab ? pillarCats(tab).includes(p.category) && p.featured : p.featured,
    )
    .concat(
      tab
        ? catalog.products.filter(
            (p) => pillarCats(tab).includes(p.category) && !p.featured,
          )
        : [],
    )
    .slice(0, 8);
  const hero = catalog.bundles[0];
  const project =
    catalog.posts.find((p) => p.slug === 'sauna-temperature-monitor') ??
    catalog.posts.find((p) => p.pillar === 'build') ??
    catalog.posts[0];
  const latest = [...catalog.posts]
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .filter((p) => p.slug !== project?.slug)
    .slice(0, 6);

  return (
    <div>
      {/* Hero */}
      <section className="bg-ink text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:py-20">
          <div>
            <p className="text-sm font-medium tracking-wide text-orange-300">
              {t('Solder · 3D print · Build')}
            </p>
            <h1 className="mt-4 text-[40px] font-semibold leading-[1.05] sm:text-[56px]">
              {t('Make things with your hands.')}
            </h1>
            <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-blue-100/85">
              {t(
                'Learn to solder on a kit that becomes a radio. Print a case that fits. Put an ESP32 inside and make it useful in the garden, the garage or the sauna. Guides, parts and tools in one place.',
              )}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/blog"
                className="inline-flex h-12 items-center gap-2 rounded-token bg-accent px-6 font-semibold text-white hover:bg-accent-hover"
              >
                {t('Pick a project')} <Icon name="arrow" className="h-5 w-5" />
              </Link>
              <Link
                to="/blog/learn-to-solder-first-ten-joints"
                className="text-sm font-semibold text-white underline-offset-4 hover:underline"
              >
                {t('Never soldered? Start here')}
              </Link>
            </div>
            <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-blue-100/75">
              <span className="flex items-center gap-2">
                <Icon name="check" className="h-4 w-4 text-orange-300" />{' '}
                {catalog.products.length} {t('products in stock')}
              </span>
              <span className="flex items-center gap-2">
                <Icon name="check" className="h-4 w-4 text-orange-300" />{' '}
                {t('Ships in 1 working day')}
              </span>
              <span className="flex items-center gap-2">
                <Icon name="check" className="h-4 w-4 text-orange-300" />{' '}
                {t('DPD and Omniva lockers')}
              </span>
            </p>
          </div>
          {project ? (
            <Link
              to={`/blog/${project.slug}`}
              className="group relative block rounded-[28px] bg-white/[.06] p-4 ring-1 ring-white/10"
            >
              <PostCover post={project} catalog={catalog} />
              <div className="px-2 pt-4">
                <p className="text-xs uppercase tracking-widest text-orange-300">
                  {t('Project of the week')}
                </p>
                <p className="mt-1 font-display text-xl font-semibold group-hover:underline">
                  {project.title}
                </p>
                <p className="mt-1 line-clamp-2 text-sm text-blue-100/75">
                  {project.summary}
                </p>
              </div>
            </Link>
          ) : null}
        </div>
      </section>

      {/* The three paths */}
      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="mb-10 max-w-2xl">
          <h2 className="text-[28px] font-semibold text-ink sm:text-[34px]">
            {t('Three skills, one workbench')}
          </h2>
          <p className="mt-2 text-fg-muted">
            {t(
              'Most projects need all three. Start with the one you are missing.',
            )}
          </p>
        </div>
        <div
          className={`grid gap-6 ${pillars.length === 2 ? 'lg:grid-cols-2' : 'lg:grid-cols-3'}`}
        >
          {pillars.map((pillar) => {
            const image = catalog.products.find(
              (p) => p.slug === PILLAR_PRODUCT[pillar.id],
            )?.image;
            const guide = catalog.posts.find((p) => p.pillar === pillar.id);
            return (
              <div
                key={pillar.id}
                className={`flex flex-col overflow-hidden rounded-[24px] ${pillar.tint}`}
              >
                <div className="flex items-start justify-between gap-4 p-7 pb-0">
                  <div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${pillar.chip}`}
                    >
                      {t(pillar.verb)}
                    </span>
                    <h3 className="mt-4 text-[24px] font-semibold leading-tight text-ink">
                      {t(pillar.title)}
                    </h3>
                  </div>
                  {image ? (
                    <img
                      src={image}
                      alt=""
                      className="h-24 w-24 shrink-0 object-contain"
                    />
                  ) : null}
                </div>
                <p className="px-7 pt-3 text-sm leading-relaxed text-fg-muted">
                  {t(pillar.blurb)}
                </p>
                <div className="flex flex-wrap gap-2 px-7 pt-5">
                  {pillar.categories.map((slug) => {
                    const c = catalog.categories.find((x) => x.slug === slug);
                    return c ? (
                      <Link
                        key={slug}
                        to={`/c/${slug}`}
                        className="rounded-full bg-white px-3 py-1.5 text-sm font-medium text-ink hover:text-brand"
                      >
                        {c.title}
                      </Link>
                    ) : null;
                  })}
                </div>
                {guide ? (
                  <Link
                    to={`/blog/${guide.slug}`}
                    className="mt-auto flex items-center justify-between gap-3 border-t border-black/5 px-7 py-5 text-sm font-semibold text-ink hover:text-brand"
                  >
                    <span>
                      <span className="block text-xs font-medium uppercase tracking-wider text-fg-subtle">
                        {t('First guide')}
                      </span>
                      {guide.title}
                    </span>
                    <Icon name="arrow" className="h-5 w-5 shrink-0" />
                  </Link>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* Newest guides */}
      {latest.length ? (
        <section className="bg-soft">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
            <div className="mb-8 flex items-end justify-between gap-4">
              <div>
                <h2 className="text-[28px] font-semibold text-ink sm:text-[34px]">
                  {t('Projects and guides')}
                </h2>
                <p className="mt-2 text-fg-muted">
                  {t(
                    'Every guide ends with its parts list, so you can start tonight.',
                  )}
                </p>
              </div>
              <Link
                to="/blog"
                className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-ink sm:inline-flex"
              >
                {t('All {n} guides', { n: catalog.posts.length })}{' '}
                <Icon name="arrow" className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {latest.map((p) => (
                <PostCard key={p.slug} post={p} catalog={catalog} />
              ))}
            </div>
            <Link
              to="/blog"
              className="mt-10 inline-flex items-center gap-1 text-sm font-semibold text-ink sm:hidden"
            >
              {t('All {n} guides', { n: catalog.posts.length })}{' '}
              <Icon name="arrow" className="h-4 w-4" />
            </Link>
          </div>
        </section>
      ) : null}

      {/* Makers: what people built with these parts */}
      {catalog.builds.length ? (
        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-[28px] font-semibold text-ink sm:text-[34px]">
                {t('What our makers built')}
              </h2>
              <p className="mt-2 text-fg-muted">
                {t(
                  'The whole story, mistakes included, and every part to make your own.',
                )}
              </p>
            </div>
            <Link
              to="/makers"
              className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-ink sm:inline-flex"
            >
              {t('All makers')} <Icon name="arrow" className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.builds.slice(0, 3).map((b) => (
              <BuildCard key={b.slug} build={b} catalog={catalog} />
            ))}
          </div>
          <Link
            to="/makers"
            className="mt-10 inline-flex items-center gap-1 text-sm font-semibold text-ink sm:hidden"
          >
            {t('All makers')} <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </section>
      ) : null}

      {/* Bundles by goal, image and text taking turns */}
      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="mb-10 text-center">
          <h2 className="text-[28px] font-semibold text-ink sm:text-[34px]">
            {t('Pick a bundle by what you want to build')}
          </h2>
          <p className="mt-2 text-fg-muted">
            {t(
              'Everything for one project in one parcel, cheaper than the parts one by one.',
            )}
          </p>
        </div>
        <div className="space-y-6">
          {catalog.bundles.slice(0, 3).map((b, i) => (
            <div
              key={b.slug}
              className={`grid items-center overflow-hidden rounded-[24px] bg-soft lg:grid-cols-2 ${i % 2 ? 'lg:[&>*:first-child]:order-2' : ''}`}
            >
              <Link to={`/b/${b.slug}`} className="block bg-tint">
                <img
                  src={b.image}
                  alt={b.title}
                  className="mx-auto aspect-[4/3] w-full object-contain p-6"
                  loading="lazy"
                />
              </Link>
              <div className="p-8 sm:p-12">
                <p className="eyebrow">
                  {t(levelLabel[b.level])} · {b.items.length} {t('parts')}
                </p>
                <h3 className="mt-3 text-[26px] font-semibold leading-tight text-ink">
                  {b.title}
                </h3>
                <p className="mt-2 text-fg-muted">{b.promise}</p>
                <ul className="mt-5 space-y-2.5 border-t border-border-token pt-5 text-sm">
                  {b.items.slice(0, 4).map((item) => (
                    <li
                      key={item.sku}
                      className="flex items-center gap-3 text-ink"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                      {item.quantity > 1 ? `${item.quantity} × ` : ''}
                      {findVariant(catalog, item.sku)?.product.title}
                    </li>
                  ))}
                  {b.items.length > 4 ? (
                    <li className="pl-[18px] text-fg-subtle">
                      {t('and')} {b.items.length - 4} {t('more')}
                    </li>
                  ) : null}
                </ul>
                <div className="mt-7 flex flex-wrap items-center gap-5">
                  <button
                    onClick={() => add({ bundle: b.slug, quantity: 1 })}
                    className="inline-flex h-12 items-center gap-2 rounded-token bg-accent px-5 font-semibold text-white hover:bg-accent-hover"
                  >
                    <Icon name="bag" className="h-5 w-5" /> {t('Add for')}{' '}
                    {money(b.price)}
                  </button>
                  <Link
                    to={`/b/${b.slug}`}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-ink"
                  >
                    {t('What is in the box')}{' '}
                    <Icon name="arrow" className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <TrustBar dark />

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <h2 className="mb-10 text-center text-[28px] font-semibold text-ink sm:text-[34px]">
          {t('How it works')}
        </h2>
        <div className="grid gap-5 md:grid-cols-3">
          {STEPS.map(([icon, title, text], i) => (
            <div
              key={title}
              className="rounded-[20px] border border-border-token p-7"
            >
              <div className="flex items-center justify-between">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-tint text-brand">
                  <Icon name={icon} className="h-6 w-6" />
                </span>
                <span className="rounded-full bg-soft px-3 py-1 text-xs font-semibold text-fg-muted">
                  {t('Step')} {i + 1}
                </span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-ink">
                {t(title)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-fg-muted">
                {t(text)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Popular products, with tabs */}
      <section className="mx-auto max-w-7xl px-5 pb-8 sm:px-8">
        <h2 className="text-center text-[28px] font-semibold text-ink sm:text-[34px]">
          {t('Popular with makers')}
        </h2>
        <div className="mt-6 flex gap-2 overflow-x-auto pb-2 scrollbar-none sm:justify-center">
          {[['', 'Bestsellers'], ...pillars.map((p) => [p.id, p.title])].map(
            ([slug, title]) => (
              <button
                key={slug}
                onClick={() => setTab(slug)}
                className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium ${tab === slug ? 'bg-ink text-white' : 'bg-soft text-fg-muted hover:text-ink'}`}
              >
                {t(title)}
              </button>
            ),
          )}
        </div>
        <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4">
          {popular.map((p) => (
            <ProductCard key={p.slug} product={p} />
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link
            to={tab ? `/c/${pillarCats(tab)[0]}` : '/shop'}
            className="inline-flex items-center gap-1 text-sm font-semibold text-ink"
          >
            {t('See all')} <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* The monthly box */}
      {catalog.monthlyBox ? (
        <section className="mx-auto mt-8 max-w-7xl px-5 sm:px-8">
          <div className="grid overflow-hidden rounded-[24px] bg-ink text-white lg:grid-cols-2">
            <div className="p-8 sm:p-12">
              <p className="text-xs uppercase tracking-widest text-orange-300">
                {t('Monthly learning kit box')}
              </p>
              <h2 className="mt-3 text-[30px] font-semibold leading-tight">
                {t('A new project every month, around one Pico 2 W.')}
              </h2>
              <ul className="mt-6 space-y-3 text-blue-100/85">
                {catalog.monthlyBox.themes.slice(0, 3).map((t) => (
                  <li key={t.month} className="flex gap-3">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-semibold text-orange-300">
                      {t.month}
                    </span>
                    {t.title}
                  </li>
                ))}
              </ul>
              <Link
                to="/monthly-box"
                className="mt-8 inline-flex h-12 items-center rounded-token bg-accent px-6 font-semibold text-white hover:bg-accent-hover"
              >
                {money(catalog.monthlyBox.price)}{' '}
                {t('a month · pause any time')}
              </Link>
            </div>
            <div className="hidden bg-white/[.04] p-10 lg:block">
              <img
                src={
                  catalog.bundles.find((b) => b.slug.includes('pico'))?.image ??
                  hero?.image
                }
                alt=""
                className="mx-auto h-full max-h-80 object-contain"
              />
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
