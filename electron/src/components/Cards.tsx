import { t } from '../i18n.ts';
// A product or a bundle in a grid: a tinted image well with badges, then the
// brand, the name, the code, two key specs, the stock line and the price,
// like the storefront this shop was rebuilt from, plus what electronics
// buyers look for (a product code, key specs, compare).

import { Link } from 'react-router-dom';
import { levelLabel, money } from '../domain/format.ts';
import { bundleListValue } from '../domain/pricing.ts';
import type { Bundle, Catalog, Product } from '../domain/types.ts';
import { useStore } from '../store.tsx';
import { Icon } from './Icon.tsx';
import { Badge, Button, Price, StockLine } from './ui.tsx';

export function ProductCard({
  product,
  layout = 'grid',
}: {
  product: Product;
  layout?: 'grid' | 'list';
}) {
  const { add, compare, toggleCompare } = useStore();
  const prices = product.variants.map((v) => v.price);
  const first = product.variants[0];
  const stock = product.variants.reduce((n, v) => n + (v.available ?? 0), 0);
  const sale = product.variants.find(
    (v) => v.compareAtPrice && v.compareAtPrice > v.price,
  );
  const off = sale
    ? Math.round((1 - sale.price / sale.compareAtPrice!) * 100)
    : 0;
  const list = layout === 'list';
  return (
    <div
      className={`group flex ${list ? 'flex-row gap-5 border-b border-border-token py-5' : 'flex-col'}`}
    >
      <Link
        to={`/p/${product.slug}`}
        className={`relative block shrink-0 overflow-hidden rounded-token-lg bg-tint ${list ? 'h-40 w-40' : 'aspect-square'}`}
      >
        <img
          src={product.photo?.url ?? product.image}
          alt={product.title}
          className={`h-full w-full transition duration-300 group-hover:scale-[1.04] ${product.photo ? (product.photo.preview ? 'bg-white object-contain p-[4%]' : 'object-cover') : 'object-contain p-[6%]'}`}
          loading="lazy"
          referrerPolicy="no-referrer"
        />
        <span className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {off ? <Badge tone="accent">−{off}%</Badge> : null}
          {product.featured ? (
            <Badge tone="ink">{t('Bestseller')}</Badge>
          ) : null}
          {stock > 0 && stock <= 5 ? (
            <Badge tone="grey">
              {t('Last')} {stock}
            </Badge>
          ) : null}
        </span>
      </Link>
      <div className={`flex flex-1 flex-col ${list ? '' : 'px-1 pt-4'}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="eyebrow">{product.brand}</span>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-fg-subtle hover:text-ink">
            <input
              type="checkbox"
              checked={compare.includes(product.slug)}
              onChange={() => toggleCompare(product.slug)}
              className="accent-[var(--admin-ink)]"
              aria-label={t('Compare {name}', { name: product.title })}
            />
            <span className="hidden sm:inline">{t('Compare')}</span>
          </label>
        </div>
        <Link
          to={`/p/${product.slug}`}
          className="mt-1.5 text-[16px] font-medium leading-snug text-ink hover:text-brand"
        >
          {product.title}
        </Link>
        <p className="mt-1 font-mono text-[11px] text-fg-subtle">{first.sku}</p>
        <ul className="mt-2 hidden space-y-0.5 text-[13px] text-fg-muted sm:block">
          {product.specs.slice(0, 2).map((s) => (
            <li key={s} className="line-clamp-1">
              · {s}
            </li>
          ))}
        </ul>
        <div className="mt-3">
          <StockLine available={stock} />
        </div>
        <div className="mt-auto flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {prices.length > 1 ? (
              <span className="mr-1 text-xs text-fg-subtle">{t('from')}</span>
            ) : null}
            <Price
              cents={Math.min(...prices)}
              was={prices.length === 1 ? first.compareAtPrice : null}
            />
          </div>
          {product.variants.length === 1 ? (
            <Button
              kind="accent"
              className="min-h-10 w-full px-4 sm:w-auto"
              disabled={stock <= 0}
              onClick={() => add({ sku: first.sku, quantity: 1 })}
              aria-label={t('Add {name} to the cart', { name: product.title })}
            >
              <Icon name="bag" className="h-4 w-4" /> {t('Add')}
            </Button>
          ) : (
            <Link
              to={`/p/${product.slug}`}
              className="inline-flex min-h-10 items-center justify-center rounded-token px-4 text-sm font-semibold text-ink ring-1 ring-inset ring-border-token hover:ring-ink"
            >
              {product.variants.length} {t('options')}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export function BundleCard({
  bundle,
  catalog,
}: {
  bundle: Bundle;
  catalog: Catalog;
}) {
  const { add } = useStore();
  const value = bundleListValue(catalog, bundle);
  return (
    <div className="group flex flex-col">
      <Link
        to={`/b/${bundle.slug}`}
        className="relative block aspect-[4/3] overflow-hidden rounded-token-lg bg-tint"
      >
        <img
          src={bundle.image}
          alt={bundle.title}
          className="h-full w-full object-contain p-[4%] transition duration-300 group-hover:scale-[1.03]"
          loading="lazy"
        />
        <span className="absolute left-3 top-3 flex gap-1.5">
          <Badge tone="accent">
            {t('Save')} {money(value - bundle.price)}
          </Badge>
          <Badge tone="grey">
            {bundle.items.length} {t('parts')}
          </Badge>
        </span>
      </Link>
      <div className="flex flex-1 flex-col px-1 pt-4">
        <span className="eyebrow">
          {t('Bundle ·')} {t(levelLabel[bundle.level])}
        </span>
        <Link
          to={`/b/${bundle.slug}`}
          className="mt-1.5 font-display text-xl font-semibold leading-snug text-ink hover:text-brand"
        >
          {bundle.title}
        </Link>
        <p className="mt-1.5 text-sm text-fg-muted">{bundle.promise}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <Price cents={bundle.price} was={value} />
          <Button
            kind="accent"
            className="min-h-10 px-4"
            onClick={() => add({ bundle: bundle.slug, quantity: 1 })}
          >
            <Icon name="bag" className="h-4 w-4" /> {t('Add bundle')}
          </Button>
        </div>
      </div>
    </div>
  );
}
