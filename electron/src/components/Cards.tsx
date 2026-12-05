// A product or a bundle in a grid.

import { Link } from 'react-router-dom';
import { levelLabel, money } from '../domain/format.ts';
import { bundleListValue } from '../domain/pricing.ts';
import type { Bundle, Catalog, Product } from '../domain/types.ts';
import { useStore } from '../store.tsx';
import { Badge, Button, Price, StockBadge } from './ui.tsx';

export function ProductCard({ product }: { product: Product }) {
  const { add } = useStore();
  const prices = product.variants.map((v) => v.price);
  const first = product.variants[0];
  const stock = product.variants.reduce((n, v) => n + (v.available ?? 0), 0);
  return (
    <div className="group flex flex-col overflow-hidden rounded-token-lg border border-border-token bg-surface shadow-sm transition hover:shadow-md">
      <Link
        to={`/p/${product.slug}`}
        className="block aspect-[4/3] overflow-hidden bg-slate-50"
      >
        <img
          src={product.image}
          alt=""
          className="h-full w-full object-cover transition group-hover:scale-[1.03]"
          loading="lazy"
        />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center gap-2 text-xs text-fg-subtle">
          <span>{product.brand}</span>
          <span>·</span>
          <span>{levelLabel[product.level]}</span>
        </div>
        <Link
          to={`/p/${product.slug}`}
          className="font-semibold leading-snug text-fg hover:text-brand"
        >
          {product.title}
        </Link>
        <p className="line-clamp-2 text-sm text-fg-muted">{product.summary}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <div>
            {prices.length > 1 ? (
              <span className="mr-1 text-xs text-fg-subtle">from</span>
            ) : null}
            <Price
              cents={Math.min(...prices)}
              was={prices.length === 1 ? first.compareAtPrice : null}
            />
          </div>
          <StockBadge available={stock} />
        </div>
        {product.variants.length === 1 ? (
          <Button
            kind="secondary"
            className="mt-1 w-full"
            disabled={stock <= 0}
            onClick={() => add({ sku: first.sku, quantity: 1 })}
          >
            Add to cart
          </Button>
        ) : (
          <Link
            to={`/p/${product.slug}`}
            className="mt-1 rounded-token py-2.5 text-center text-sm font-semibold text-brand ring-1 ring-inset ring-border-token hover:bg-slate-50"
          >
            Choose {product.variants.length} options
          </Link>
        )}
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
    <div className="flex flex-col overflow-hidden rounded-token-lg border border-orange-200 bg-surface shadow-sm">
      <Link
        to={`/b/${bundle.slug}`}
        className="relative block aspect-[4/3] bg-orange-50"
      >
        <img
          src={bundle.image}
          alt=""
          className="h-full w-full object-cover"
          loading="lazy"
        />
        <span className="absolute left-3 top-3 rounded-full bg-accent px-3 py-1 text-xs font-bold text-white shadow">
          Save {money(value - bundle.price)}
        </span>
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex gap-2">
          <Badge tone="orange">Bundle · {bundle.items.length} parts</Badge>
          <Badge>{levelLabel[bundle.level]}</Badge>
        </div>
        <Link
          to={`/b/${bundle.slug}`}
          className="text-lg font-bold leading-snug text-fg hover:text-brand"
        >
          {bundle.title}
        </Link>
        <p className="text-sm text-fg-muted">{bundle.promise}</p>
        <div className="mt-auto flex items-end justify-between pt-2">
          <Price cents={bundle.price} was={value} />
          <Button
            kind="accent"
            onClick={() => add({ bundle: bundle.slug, quantity: 1 })}
          >
            Add bundle
          </Button>
        </div>
      </div>
    </div>
  );
}
