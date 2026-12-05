import { NOUNS, t, tn } from '../i18n.ts';
// An aisle (/c/:category) or the whole shop (/shop?q=…).
// The page head and the grid follow the storefront this shop was rebuilt
// from; the filters follow electronics shops: stock, brand and spec filters
// (connectivity, voltage, interface, language, memory) with counts, a
// sort, grid / list, and "showing n of m".

import { Dialog, DialogPanel } from '@headlessui/react';
import { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { ProductCard } from '../components/Cards.tsx';
import { Icon } from '../components/Icon.tsx';
import { Breadcrumbs, Spinner } from '../components/ui.tsx';
import { facetCounts, FACETS } from '../domain/facets.ts';
import { levelLabel } from '../domain/format.ts';
import type { Product } from '../domain/types.ts';
import { useStore } from '../store.tsx';

const SORTS = {
  featured: 'Most popular',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
  name: 'Name A–Z',
};
const minPrice = (p: Product) => Math.min(...p.variants.map((v) => v.price));
const inStock = (p: Product) => p.variants.some((v) => (v.available ?? 0) > 0);

type Picks = Record<string, string[]>;

function Group({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border-b border-border-token py-4">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between text-sm font-semibold text-ink"
      >
        {title}
        <Icon
          name="chevron"
          className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open ? <div className="mt-3 space-y-2">{children}</div> : null}
    </div>
  );
}

function Check({
  checked,
  onChange,
  label,
  count,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  count: number;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-fg-muted hover:text-ink">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 accent-[var(--admin-ink)]"
      />
      <span className="flex-1">{label}</span>
      <span className="text-xs text-fg-subtle">{count}</span>
    </label>
  );
}

export function Shop() {
  const { catalog } = useStore();
  const { category } = useParams();
  const [params] = useSearchParams();
  const q = (params.get('q') ?? '').toLowerCase().trim();
  const [picks, setPicks] = useState<Picks>({});
  const [stockOnly, setStockOnly] = useState(false);
  const [sort, setSort] = useState<keyof typeof SORTS>('featured');
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [key, setKey] = useState(`${category}|${q}`);
  if (key !== `${category}|${q}`) {
    // Another aisle or search: start without filters.
    setKey(`${category}|${q}`);
    setPicks({});
  }

  const aisle = catalog?.categories.find((c) => c.slug === category);
  const base = useMemo(
    () =>
      (catalog?.products ?? []).filter(
        (p) =>
          (!category || p.category === category) &&
          (!q ||
            `${p.title} ${p.brand} ${p.summary} ${p.tags.join(' ')} ${p.variants.map((v) => v.sku).join(' ')}`
              .toLowerCase()
              .includes(q)),
      ),
    [catalog, category, q],
  );
  if (!catalog) return <Spinner />;

  const brands = [...new Set(base.map((p) => p.brand))].sort();
  const matches = (p: Product, skip?: string) =>
    (!stockOnly || inStock(p)) &&
    (skip === 'brand' ||
      !picks.brand?.length ||
      picks.brand.includes(p.brand)) &&
    (skip === 'level' ||
      !picks.level?.length ||
      picks.level.includes(p.level)) &&
    FACETS.every(
      (f) =>
        f.key === skip ||
        !picks[f.key]?.length ||
        f.values(p).some((v) => picks[f.key].includes(v)),
    );
  const shown = base
    .filter((p) => matches(p))
    .sort((a, b) =>
      sort === 'price-asc'
        ? minPrice(a) - minPrice(b)
        : sort === 'price-desc'
          ? minPrice(b) - minPrice(a)
          : sort === 'name'
            ? a.title.localeCompare(b.title)
            : Number(b.featured) - Number(a.featured),
    );
  const toggle = (group: string, value: string) =>
    setPicks((p) => ({
      ...p,
      [group]: p[group]?.includes(value)
        ? p[group].filter((v) => v !== value)
        : [...(p[group] ?? []), value],
    }));
  const chosen = Object.entries(picks).flatMap(([g, values]) =>
    values.map((v) => [g, v]),
  );

  const filters = (
    <div>
      <Group title={t('Availability')}>
        <Check
          checked={stockOnly}
          onChange={() => setStockOnly(!stockOnly)}
          label={t('In stock, ships in 1 working day')}
          count={base.filter(inStock).length}
        />
      </Group>
      <Group title={t('Brand')}>
        {brands.map((b) => (
          <Check
            key={b}
            checked={!!picks.brand?.includes(b)}
            onChange={() => toggle('brand', b)}
            label={b}
            count={
              base.filter((p) => p.brand === b && matches(p, 'brand')).length
            }
          />
        ))}
      </Group>
      {facetCounts(base).map((f) => (
        <Group key={f.key} title={t(f.title)}>
          {f.options.map((o) => (
            <Check
              key={o.value}
              checked={!!picks[f.key]?.includes(o.value)}
              onChange={() => toggle(f.key, o.value)}
              label={t(o.label)}
              count={
                base.filter(
                  (p) => f.values(p).includes(o.value) && matches(p, f.key),
                ).length
              }
            />
          ))}
        </Group>
      ))}
      <Group title={t('Level')}>
        {(['beginner', 'intermediate', 'advanced'] as const).map((l) => (
          <Check
            key={l}
            checked={!!picks.level?.includes(l)}
            onChange={() => toggle('level', l)}
            label={t(levelLabel[l])}
            count={
              base.filter((p) => p.level === l && matches(p, 'level')).length
            }
          />
        ))}
      </Group>
    </div>
  );

  const title =
    aisle?.title ?? (q ? t('Results for “{q}”', { q }) : t('All products'));
  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <Breadcrumbs items={[['Home', '/'], [title]]} />
      <h1 className="text-[34px] font-semibold leading-tight text-ink sm:text-[40px]">
        {title}
      </h1>
      <p className="mt-2 max-w-2xl text-fg-muted">
        {aisle?.blurb ?? tn(base.length, ...NOUNS.product)}
      </p>

      <div className="mt-8 grid gap-10 lg:grid-cols-[250px_1fr]">
        <aside className="hidden lg:block">{filters}</aside>
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-token pb-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setFiltersOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-token px-4 text-sm font-semibold text-ink ring-1 ring-inset ring-border-token lg:hidden"
              >
                <Icon name="filter" className="h-4 w-4" /> {t('Filters')}
              </button>
              <span className="text-sm text-fg-muted">
                {t('Showing')}{' '}
                <strong className="text-ink">{shown.length}</strong> {t('of')}{' '}
                {base.length}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label={t('Sort')}
                className="h-10 rounded-token border border-border-token bg-white px-3 text-sm text-ink"
                value={sort}
                onChange={(e) => setSort(e.target.value as keyof typeof SORTS)}
              >
                {Object.entries(SORTS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {t(v)}
                  </option>
                ))}
              </select>
              <div className="hidden overflow-hidden rounded-token ring-1 ring-inset ring-border-token sm:flex">
                {(['grid', 'list'] as const).map((l) => (
                  <button
                    key={l}
                    onClick={() => setLayout(l)}
                    aria-label={t(l === 'grid' ? 'Grid view' : 'List view')}
                    aria-pressed={layout === l}
                    className={`grid h-10 w-10 place-items-center ${layout === l ? 'bg-ink text-white' : 'text-fg-muted hover:text-ink'}`}
                  >
                    <Icon name={l} className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>
          </div>
          {chosen.length ? (
            <div className="flex flex-wrap gap-2 pt-4">
              {chosen.map(([g, v]) => (
                <button
                  key={g + v}
                  onClick={() => toggle(g, v)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-tint px-3 py-1.5 text-xs font-medium text-ink"
                >
                  {FACETS.find((f) => f.key === g)?.options.find(
                    (o) => o.value === v,
                  )?.label ??
                    t(levelLabel[v]) ??
                    v}{' '}
                  <Icon name="close" className="h-3 w-3" />
                </button>
              ))}
              <button
                onClick={() => setPicks({})}
                className="text-xs font-medium text-fg-muted underline"
              >
                {t('Clear all')}
              </button>
            </div>
          ) : null}
          <div
            className={
              layout === 'grid'
                ? 'mt-8 grid grid-cols-2 gap-x-5 gap-y-10 xl:grid-cols-3'
                : 'mt-2'
            }
          >
            {shown.map((p) => (
              <ProductCard key={p.slug} product={p} layout={layout} />
            ))}
          </div>
          {!shown.length ? (
            <p className="py-20 text-center text-fg-muted">
              {t('Nothing matches these filters.')}
            </p>
          ) : null}
        </div>
      </div>

      <Dialog
        open={filtersOpen}
        onClose={setFiltersOpen}
        className="relative z-50 lg:hidden"
      >
        <div className="fixed inset-0 bg-ink/40" aria-hidden="true" />
        <DialogPanel className="fixed inset-y-0 left-0 w-[86%] max-w-sm overflow-y-auto bg-white px-6 pb-24 pt-6">
          <div className="flex items-center justify-between">
            <p className="font-display text-xl font-semibold text-ink">
              {t('Filters')}
            </p>
            <button
              onClick={() => setFiltersOpen(false)}
              aria-label={t('Close filters')}
            >
              <Icon name="close" />
            </button>
          </div>
          {filters}
          <button
            onClick={() => setFiltersOpen(false)}
            className="fixed bottom-4 left-6 right-[calc(14%+1.5rem)] h-12 max-w-[calc(24rem-3rem)] rounded-token bg-ink font-semibold text-white"
          >
            {t('Show')} {tn(shown.length, ...NOUNS.productShown)}
          </button>
        </DialogPanel>
      </Dialog>
    </div>
  );
}
