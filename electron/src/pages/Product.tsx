import { t } from '../i18n.ts';
// A product page, laid out like the storefront this shop was rebuilt from:
// the picture left; right the aisle, the name, the price, the options as
// pills, the stock and delivery line, an offer box, the quantity and one big
// buy button, a 2 × 2 trust block and tabs. Added for electronics: the
// product code, a specs table, compare, "frequently bought together".

import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BundleCard, ProductCard } from '../components/Cards.tsx';
import { Icon } from '../components/Icon.tsx';
import {
  Breadcrumbs,
  Price,
  QuantityInput,
  Spinner,
  StockLine,
} from '../components/ui.tsx';
import { levelLabel, money } from '../domain/format.ts';
import type { Product } from '../domain/types.ts';
import { useStore } from '../store.tsx';

const TRUST = [
  ['truck', 'Ships in 1 working day', 'order by 14:00'],
  ['locker', 'DPD or Omniva locker', '€2.99, free from €75'],
  ['return', '14-day returns', 'unused and in its box'],
  ['shield', '2-year warranty', 'original parts'],
];

/** Parts that go with this one: from its bundles first, then its aisle. */
function together(
  all: Product[],
  product: Product,
  bundles: { items: { sku: string }[] }[],
) {
  const skus = new Set(product.variants.map((v) => v.sku));
  const mates = bundles
    .filter((b) => b.items.some((i) => skus.has(i.sku)))
    .flatMap((b) =>
      b.items.map((i) =>
        all.find((p) => p.variants.some((v) => v.sku === i.sku)),
      ),
    )
    .filter((p): p is Product => !!p && p.slug !== product.slug);
  return [...new Map(mates.map((p) => [p.slug, p])).values()].slice(0, 2);
}

export function ProductPage() {
  const { slug } = useParams();
  const { catalog, add, compare, toggleCompare } = useStore();
  const [sku, setSku] = useState<string>();
  const [quantity, setQuantity] = useState(1);
  const [tab, setTab] = useState<'about' | 'specs' | 'delivery'>('about');
  // The picture shown, per product: another product starts at its first one.
  const [pick, setPick] = useState({ slug, index: 0 });
  const shown = pick.slug === slug ? pick.index : 0;
  const setShown = (index: number) => setPick({ slug, index });
  if (!catalog) return <Spinner />;
  const product = catalog.products.find((p) => p.slug === slug);
  if (!product)
    return (
      <p className="py-24 text-center text-fg-muted">
        {t('This product is not in the shop any more.')}
      </p>
    );

  const variant =
    product.variants.find((v) => v.sku === sku) ?? product.variants[0];
  const aisle = catalog.categories.find((c) => c.slug === product.category);
  const left = variant.available ?? 0;
  const skus = new Set(product.variants.map((v) => v.sku));
  const inBundles = catalog.bundles.filter((b) =>
    b.items.some((i) => skus.has(i.sku)),
  );
  // The photo first (when the product has a licensed one), then the drawing.
  const gallery = [
    ...(product.photo ? [product.photo.url] : []),
    product.image,
    ...inBundles.map((b) => b.image),
  ];
  const multiBuy = catalog.promotions.find(
    (p) => p.kind === 'multi-buy' && p.categories?.includes(product.category),
  );
  const mates = together(catalog.products, product, catalog.bundles);
  const set = [product, ...mates];
  const setTotal = set.reduce(
    (n, p) => n + (p === product ? variant.price : p.variants[0].price),
    0,
  );
  const related = catalog.products
    .filter((p) => p.category === product.category && p.slug !== product.slug)
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <Breadcrumbs
        items={[
          ['Home', '/'],
          [aisle?.title ?? t('Shop'), `/c/${product.category}`],
          [product.title],
        ]}
      />
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <div className="relative overflow-hidden rounded-[24px] bg-tint">
            <img
              src={gallery[shown] ?? product.image}
              alt={product.title}
              className={`aspect-square w-full ${product.photo && shown === 0 ? (product.photo.preview ? 'bg-white object-contain p-[4%]' : 'object-cover') : 'object-contain p-[8%]'}`}
              referrerPolicy="no-referrer"
            />
            {product.featured ? (
              <span className="absolute left-5 top-5 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white">
                {t('Bestseller')}
              </span>
            ) : null}
          </div>
          {product.photo?.preview && shown === 0 ? (
            <p className="mt-2 text-xs text-accent">
              {t('Preview picture, not licensed: only on this computer')} ·{' '}
              <a
                href={product.photo.source}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-ink"
              >
                {t('source')}
              </a>
            </p>
          ) : product.photo && shown === 0 ? (
            <p className="mt-2 text-xs text-fg-subtle">
              {t('Photo')}: {product.photo.author || t('unknown author')},{' '}
              <a
                href={product.photo.licenceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-ink"
              >
                {product.photo.licence}
              </a>{' '}
              ·{' '}
              <a
                href={product.photo.source}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-ink"
              >
                {t('source')}
              </a>
            </p>
          ) : null}
          <div className="mt-3 grid grid-cols-4 gap-3">
            {gallery.slice(0, 4).map((src, i) => (
              <button
                key={src + i}
                type="button"
                aria-label={t('Show picture {n}', { n: i + 1 })}
                onClick={() => setShown(i)}
                className={`overflow-hidden rounded-token bg-tint ${i === shown ? 'ring-2 ring-ink' : ''}`}
              >
                <img
                  src={src}
                  alt=""
                  className={`aspect-square w-full ${product.photo && i === 0 ? (product.photo.preview ? 'bg-white object-contain p-1' : 'object-cover') : 'object-contain p-2'}`}
                  referrerPolicy="no-referrer"
                />
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="eyebrow">
            {aisle?.title} · {product.brand}
          </p>
          <h1 className="mt-2 text-[30px] font-semibold leading-tight text-ink sm:text-[34px]">
            {product.title}
          </h1>
          <p className="mt-3 leading-relaxed text-fg-muted">
            {product.summary}
          </p>
          <div className="mt-5">
            <Price
              cents={variant.price}
              was={variant.compareAtPrice}
              size="lg"
            />
            <span className="ml-3 text-xs text-fg-subtle">
              {t('incl. VAT')}
            </span>
          </div>

          {product.variants.length > 1 ? (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <span className="w-full text-sm text-fg-muted sm:w-auto">
                {t('Options')}
              </span>
              {product.variants.map((v) => (
                <button
                  key={v.sku}
                  onClick={() => setSku(v.sku)}
                  aria-pressed={v.sku === variant.sku}
                  className={`min-w-[88px] rounded-token px-4 py-2 text-left text-sm transition ${v.sku === variant.sku ? 'bg-ink text-white' : 'bg-white text-ink ring-1 ring-inset ring-border-token hover:ring-ink'} ${(v.available ?? 0) <= 0 ? 'opacity-50' : ''}`}
                >
                  <span className="block font-semibold">{v.title}</span>
                  <span
                    className={`block text-xs ${v.sku === variant.sku ? 'text-blue-100/70' : 'text-fg-subtle'}`}
                  >
                    {money(v.price)}
                  </span>
                </button>
              ))}
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1">
            <StockLine available={left} />
            <span className="font-mono text-xs text-fg-subtle">
              {t('Code')} {variant.sku}
            </span>
          </div>

          {multiBuy || inBundles[0] ? (
            <div className="mt-5 flex items-start gap-3 rounded-token border border-emerald-200 bg-emerald-50 px-4 py-3">
              <Icon name="gift" className="mt-0.5 h-5 w-5 text-emerald-700" />
              {multiBuy ? (
                <p className="text-sm">
                  <strong className="text-emerald-800">
                    {t('Any 3 different')}{' '}
                    {multiBuy.categories
                      ?.map((c) =>
                        catalog.categories
                          .find((x) => x.slug === c)
                          ?.title.toLowerCase(),
                      )
                      .join(', ')}
                    {t(': save')} {multiBuy.percent}%
                  </strong>
                  <span className="block text-emerald-800/80">
                    {t('The discount is added in the cart.')}
                  </span>
                </p>
              ) : (
                <p className="text-sm">
                  <strong className="text-emerald-800">
                    {t('Also in the')} {inBundles[0].title}
                  </strong>
                  <Link
                    to={`/b/${inBundles[0].slug}`}
                    className="block text-emerald-800/80 underline"
                  >
                    {t('a first project in one box, cheaper than its parts')}
                  </Link>
                </p>
              )}
            </div>
          ) : null}

          <div className="mt-6 flex gap-3">
            <QuantityInput
              value={quantity}
              onChange={(n) =>
                setQuantity(Math.max(1, Math.min(n, Math.max(1, left), 20)))
              }
            />
            <button
              disabled={left <= 0}
              onClick={() => add({ sku: variant.sku, quantity })}
              className="flex h-12 flex-1 items-center justify-between rounded-token bg-accent px-5 font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
            >
              <span className="flex items-center gap-2 whitespace-nowrap">
                <Icon name="bag" className="h-5 w-5" />{' '}
                {left > 0 ? t('Add to cart') : t('Out of stock')}
              </span>
              <span className="hidden border-l border-white/30 pl-4 sm:inline">
                {money(variant.price * quantity)}
              </span>
            </button>
          </div>
          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-sm text-fg-muted hover:text-ink">
            <input
              type="checkbox"
              checked={compare.includes(product.slug)}
              onChange={() => toggleCompare(product.slug)}
              className="accent-[var(--admin-ink)]"
            />
            {t('Compare with other products')}
          </label>

          <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-border-token py-5">
            {TRUST.map(([icon, title, text]) => (
              <div key={title} className="flex items-start gap-3">
                <Icon name={icon} className="mt-0.5 h-5 w-5 text-brand" />
                <div className="text-sm">
                  <p className="font-semibold text-ink">{t(title)}</p>
                  <p className="text-fg-subtle">{t(text)}</p>
                </div>
              </div>
            ))}
          </div>

          <ul className="mt-5 space-y-2 text-sm">
            {product.specs.slice(0, 3).map((s) => (
              <li key={s} className="flex gap-3 text-ink">
                <Icon
                  name="check"
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                />{' '}
                {s}
              </li>
            ))}
          </ul>

          <div className="mt-8">
            <div className="flex gap-6 border-b border-border-token text-[15px]">
              {(
                [
                  ['about', 'Description'],
                  ['specs', 'Specifications'],
                  ['delivery', 'Delivery and returns'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  className={`-mb-px border-b-2 pb-3 ${tab === k ? 'border-ink font-semibold text-ink' : 'border-transparent text-fg-subtle hover:text-ink'}`}
                >
                  {t(label)}
                </button>
              ))}
            </div>
            <div className="py-5 text-sm leading-relaxed text-fg-muted">
              {tab === 'about' ? <p>{product.description}</p> : null}
              {tab === 'specs' ? (
                <table className="w-full">
                  <tbody className="divide-y divide-border-token">
                    {[
                      ['Brand', product.brand],
                      ['Product code', variant.sku],
                      ['Level', t(levelLabel[product.level])],
                      ...product.specs.map((s, i) => [i ? '' : 'Specs', s]),
                    ].map(([k, v], i) => (
                      <tr key={i}>
                        <th className="w-36 py-2.5 pr-4 text-left align-top font-medium text-ink">
                          {k ? t(k) : ''}
                        </th>
                        <td className="py-2.5">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
              {tab === 'delivery' ? (
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>
                    {t(
                      'DPD or Omniva parcel locker in Lithuania €2.99; courier to an EU address €4.99; free from €75.',
                    )}
                  </li>
                  <li>
                    {t(
                      'In-stock items ship within one working day (order by 14:00).',
                    )}
                  </li>
                  <li>
                    {t('Return unused items in their box within 14 days.')}
                  </li>
                </ul>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {mates.length ? (
        <section className="mt-16 rounded-[24px] bg-soft p-6 sm:p-10">
          <h2 className="text-2xl font-semibold text-ink">
            {t('Frequently bought together')}
          </h2>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            {set.map((p, i) => (
              <div key={p.slug} className="flex items-center gap-4">
                {i ? (
                  <Icon name="plus" className="h-5 w-5 text-fg-subtle" />
                ) : null}
                <Link to={`/p/${p.slug}`} className="w-36 text-sm">
                  <img
                    src={p.image}
                    alt=""
                    className="aspect-square w-full rounded-token bg-white object-contain p-2"
                  />
                  <span className="mt-2 line-clamp-2 block font-medium text-ink">
                    {p.title}
                  </span>
                  <span className="text-fg-muted">
                    {money(p === product ? variant.price : p.variants[0].price)}
                  </span>
                </Link>
              </div>
            ))}
            <div className="ml-auto text-right">
              <p className="text-sm text-fg-muted">
                {t('All')} {set.length}
              </p>
              <p className="font-display text-2xl font-semibold text-ink">
                {money(setTotal)}
              </p>
              <button
                onClick={() =>
                  set.forEach((p) =>
                    add({
                      sku: p === product ? variant.sku : p.variants[0].sku,
                      quantity: 1,
                    }),
                  )
                }
                className="mt-2 inline-flex h-11 items-center gap-2 rounded-token bg-ink px-5 text-sm font-semibold text-white"
              >
                <Icon name="bag" className="h-4 w-4" /> {t('Add all')}{' '}
                {set.length}
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {inBundles.length ? (
        <section className="mt-16">
          <h2 className="mb-6 text-2xl font-semibold text-ink">
            {t('In these bundles')}
          </h2>
          <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {inBundles.map((b) => (
              <BundleCard key={b.slug} bundle={b} catalog={catalog} />
            ))}
          </div>
        </section>
      ) : null}

      {related.length ? (
        <section className="mt-16">
          <h2 className="mb-6 text-2xl font-semibold text-ink">
            {t('More in')} {aisle?.title}
          </h2>
          <div className="grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
