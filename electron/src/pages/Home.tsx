import { t } from '../i18n.ts';
// The home page, in the section order of the storefront this shop was rebuilt
// from: hero, the aisles as round tiles, a "not sure?" band, bundles by goal
// (image and text taking turns), a trust bar, how it works, popular products
// with tabs, and the monthly box.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductCard } from '../components/Cards.tsx';
import { Icon } from '../components/Icon.tsx';
import { TrustBar } from '../components/Layout.tsx';
import { Spinner } from '../components/ui.tsx';
import { levelLabel, money } from '../domain/format.ts';
import { bundleListValue, findVariant } from '../domain/pricing.ts';
import { useStore } from '../store.tsx';

const AISLE_PRODUCT: Record<string, string> = {
  microcontrollers: 'arduino-uno-r4-wifi',
  'single-board-computers': 'raspberry-pi-5',
  sensors: 'hc-sr04-ultrasonic-sensor',
  'motors-robotics': 'towerpro-sg90-micro-servo',
  'learning-kits': 'arduino-starter-kit',
  accessories: 'raspberry-pi-27w-usb-c-power-supply',
};

const STEPS = [
  [
    'box',
    'Pick a bundle',
    'A board and the parts for one first project, checked to work together.',
  ],
  [
    'bolt',
    'Build it tonight',
    'Every part is in one parcel; the project needs no soldering.',
  ],
  [
    'plus',
    'Add parts as you grow',
    'Sensors, motors and drivers one by one: three different ones and they are 10% off.',
  ],
];

export function Home() {
  const { catalog, add } = useStore();
  const [tab, setTab] = useState('');
  if (!catalog) return <Spinner />;
  const imageOf = (slug: string) =>
    catalog.products.find((p) => p.slug === AISLE_PRODUCT[slug])?.image ??
    catalog.products.find((p) => p.category === slug)?.image;
  const popular = catalog.products
    .filter((p) => (tab ? p.category === tab : p.featured))
    .slice(0, 8);
  const hero = catalog.bundles[0];

  return (
    <div>
      {/* Hero */}
      <section className="bg-ink text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:py-20">
          <div>
            <p className="text-sm font-medium tracking-wide text-orange-300">
              {t('Arduino · Raspberry Pi · ESP32 · micro:bit')}
            </p>
            <h1 className="mt-4 text-[40px] font-semibold leading-[1.05] sm:text-[56px]">
              {t('Your first robot starts with one box.')}
            </h1>
            <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-blue-100/85">
              {t(
                'Bundles of boards, sensors and motors that work together, with everything for the first project. Then add parts one by one as your projects grow.',
              )}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/bundles"
                className="inline-flex h-12 items-center gap-2 rounded-token bg-accent px-6 font-semibold text-white hover:bg-accent-hover"
              >
                {t('Find your bundle')}{' '}
                <Icon name="arrow" className="h-5 w-5" />
              </Link>
              <Link
                to="/c/microcontrollers"
                className="text-sm font-semibold text-white underline-offset-4 hover:underline"
              >
                {t('Or browse the boards')}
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
          {hero ? (
            <Link
              to={`/b/${hero.slug}`}
              className="group relative block rounded-[28px] bg-white/[.06] p-4 ring-1 ring-white/10"
            >
              <div className="rounded-[22px] bg-tint">
                <img
                  src={hero.image}
                  alt={hero.title}
                  className="mx-auto aspect-[4/3] w-full object-contain p-4 transition group-hover:scale-[1.02]"
                />
              </div>
              <div className="flex items-center justify-between gap-3 px-2 pt-4">
                <div>
                  <p className="text-xs uppercase tracking-widest text-orange-300">
                    {t('Bundle of the month')}
                  </p>
                  <p className="font-display text-lg font-semibold">
                    {hero.title}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-blue-100/60 line-through">
                    {money(bundleListValue(catalog, hero))}
                  </p>
                  <p className="font-display text-2xl font-semibold">
                    {money(hero.price)}
                  </p>
                </div>
              </div>
            </Link>
          ) : null}
        </div>
      </section>

      {/* The aisles as round tiles */}
      <section className="border-b border-border-token">
        <div className="mx-auto flex max-w-7xl gap-6 overflow-x-auto px-5 py-8 scrollbar-none sm:justify-center sm:gap-10 sm:px-8">
          {catalog.categories.map((c) => (
            <Link
              key={c.slug}
              to={`/c/${c.slug}`}
              className="group flex w-24 shrink-0 flex-col items-center text-center"
            >
              <span className="grid h-24 w-24 place-items-center rounded-full bg-tint transition group-hover:bg-blue-100">
                <img
                  src={imageOf(c.slug)}
                  alt=""
                  className="h-20 w-20 object-contain"
                />
              </span>
              <span className="mt-3 text-[13px] font-medium leading-tight text-ink">
                {c.title}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Not sure? */}
      <section className="bg-soft">
        <div className="mx-auto max-w-3xl px-5 py-14 text-center sm:px-8">
          <h2 className="text-[28px] font-semibold text-ink sm:text-[34px]">
            {t('Not sure which board to start with?')}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-fg-muted">
            {t(
              'Start with a bundle: we picked a board and the parts for one project that works on the first evening. Every part is also sold on its own.',
            )}
          </p>
          <Link
            to="/bundles"
            className="mt-6 inline-flex h-12 items-center rounded-token bg-accent px-6 font-semibold text-white hover:bg-accent-hover"
          >
            {t('See the')} {catalog.bundles.length} {t('bundles')}
          </Link>
          <p className="mt-3 text-xs text-fg-subtle">
            {t('Ships as one parcel · cheaper than the parts one by one')}
          </p>
        </div>
      </section>

      {/* Bundles by goal, image and text taking turns */}
      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="mb-10 text-center">
          <h2 className="text-[28px] font-semibold text-ink sm:text-[34px]">
            {t('Pick a bundle by what you want to build')}
          </h2>
          <p className="mt-2 text-fg-muted">
            {t('Three of our')} {catalog.bundles.length}{' '}
            {t('bundles, from first circuit to first robot.')}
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
          {[
            ['', 'Bestsellers'],
            ...catalog.categories.map((c) => [c.slug, c.title]),
          ].map(([slug, title]) => (
            <button
              key={slug}
              onClick={() => setTab(slug)}
              className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium ${tab === slug ? 'bg-ink text-white' : 'bg-soft text-fg-muted hover:text-ink'}`}
            >
              {title}
            </button>
          ))}
        </div>
        <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4">
          {popular.map((p) => (
            <ProductCard key={p.slug} product={p} />
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link
            to={tab ? `/c/${tab}` : '/shop'}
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
