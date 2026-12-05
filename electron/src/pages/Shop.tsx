// An aisle (/c/:category) or the whole shop (/shop?q=…), with filters.

import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ProductCard } from '../components/Cards.tsx';
import { inputClass, Spinner } from '../components/ui.tsx';
import { levelLabel } from '../domain/format.ts';
import type { Product } from '../domain/types.ts';
import { useStore } from '../store.tsx';

const SORTS = {
  featured: 'Featured',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
  name: 'Name',
};
const minPrice = (p: Product) => Math.min(...p.variants.map((v) => v.price));

export function Shop() {
  const { catalog } = useStore();
  const { category } = useParams();
  const [params] = useSearchParams();
  const q = (params.get('q') ?? '').toLowerCase();
  const [brands, setBrands] = useState<string[]>([]);
  const [levels, setLevels] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [inStock, setInStock] = useState(false);
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState<keyof typeof SORTS>('featured');

  const aisle = catalog?.categories.find((c) => c.slug === category);
  const base = useMemo(
    () =>
      (catalog?.products ?? []).filter(
        (p) =>
          (!category || p.category === category) &&
          (!q ||
            `${p.title} ${p.brand} ${p.summary} ${p.tags.join(' ')}`
              .toLowerCase()
              .includes(q)),
      ),
    [catalog, category, q],
  );
  const facet = (pick: (p: Product) => string[]) =>
    [...new Set(base.flatMap(pick))].sort();
  const shown = base
    .filter((p) => !brands.length || brands.includes(p.brand))
    .filter((p) => !levels.length || levels.includes(p.level))
    .filter((p) => !tags.length || tags.every((t) => p.tags.includes(t)))
    .filter((p) => !inStock || p.variants.some((v) => (v.available ?? 0) > 0))
    .filter((p) => !maxPrice || minPrice(p) <= Number(maxPrice) * 100)
    .sort((a, b) =>
      sort === 'price-asc'
        ? minPrice(a) - minPrice(b)
        : sort === 'price-desc'
          ? minPrice(b) - minPrice(a)
          : sort === 'name'
            ? a.title.localeCompare(b.title)
            : Number(b.featured) - Number(a.featured),
    );
  if (!catalog) return <Spinner />;

  const toggle = (list: string[], set: (v: string[]) => void, value: string) =>
    set(
      list.includes(value) ? list.filter((x) => x !== value) : [...list, value],
    );
  const Check = ({
    list,
    set,
    value,
    label,
  }: {
    list: string[];
    set: (v: string[]) => void;
    value: string;
    label: string;
  }) => (
    <label className="flex items-center gap-2 py-0.5 text-sm">
      <input
        type="checkbox"
        checked={list.includes(value)}
        onChange={() => toggle(list, set, value)}
        className="accent-[var(--admin-primary)]"
      />
      {label}
    </label>
  );

  return (
    <div>
      <nav className="mb-2 text-sm text-fg-subtle">
        <Link to="/" className="hover:text-brand">
          Home
        </Link>{' '}
        / {aisle?.title ?? (q ? `Search “${q}”` : 'All products')}
      </nav>
      <h1 className="text-3xl font-bold">
        {aisle?.title ?? (q ? `Search results for “${q}”` : 'All products')}
      </h1>
      {aisle ? (
        <p className="mt-1 max-w-3xl text-fg-muted">{aisle.blurb}</p>
      ) : null}
      <div className="mt-6 grid gap-6 lg:grid-cols-[230px_1fr]">
        <aside className="space-y-5 rounded-token-lg border border-border-token bg-surface p-4 text-sm lg:self-start">
          <div>
            <p className="mb-1 font-semibold">Brand</p>
            {facet((p) => [p.brand]).map((b) => (
              <Check
                key={b}
                list={brands}
                set={setBrands}
                value={b}
                label={b}
              />
            ))}
          </div>
          <div>
            <p className="mb-1 font-semibold">Level</p>
            {['beginner', 'intermediate', 'advanced'].map((l) => (
              <Check
                key={l}
                list={levels}
                set={setLevels}
                value={l}
                label={levelLabel[l]}
              />
            ))}
          </div>
          <div>
            <p className="mb-1 font-semibold">Features</p>
            <div className="flex flex-wrap gap-1.5">
              {facet((p) => p.tags)
                .slice(0, 18)
                .map((t) => (
                  <button
                    key={t}
                    onClick={() => toggle(tags, setTags, t)}
                    className={`rounded-full px-2.5 py-1 text-xs ring-1 ring-inset ${tags.includes(t) ? 'bg-brand text-white ring-brand' : 'ring-border-token hover:bg-slate-50'}`}
                  >
                    {t}
                  </button>
                ))}
            </div>
          </div>
          <div>
            <p className="mb-1 font-semibold">Price up to (€)</p>
            <input
              className={inputClass}
              inputMode="numeric"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value.replace(/\D/g, ''))}
              placeholder="any"
            />
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => setInStock(e.target.checked)}
            />{' '}
            In stock only
          </label>
        </aside>
        <div>
          <div className="mb-4 flex items-center justify-between gap-2 text-sm">
            <span className="text-fg-muted">{shown.length} products</span>
            <select
              aria-label="Sort"
              className={`${inputClass} w-auto`}
              value={sort}
              onChange={(e) => setSort(e.target.value as keyof typeof SORTS)}
            >
              {Object.entries(SORTS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
          </div>
          {!shown.length ? (
            <p className="py-16 text-center text-fg-subtle">
              Nothing matches these filters.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
