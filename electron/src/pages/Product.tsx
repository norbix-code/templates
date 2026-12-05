import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BundleCard } from '../components/Cards.tsx';
import {
  Badge,
  Button,
  Price,
  Spinner,
  StockBadge,
} from '../components/ui.tsx';
import { levelLabel } from '../domain/format.ts';
import { useStore } from '../store.tsx';

export function ProductPage() {
  const { slug } = useParams();
  const { catalog, add } = useStore();
  const product = catalog?.products.find((p) => p.slug === slug);
  const [sku, setSku] = useState<string>();
  const [quantity, setQuantity] = useState(1);
  if (!catalog) return <Spinner />;
  if (!product)
    return (
      <p className="py-20 text-center text-fg-muted">
        This product is not in the shop any more.
      </p>
    );
  const variant =
    product.variants.find((v) => v.sku === sku) ?? product.variants[0];
  const aisle = catalog.categories.find((c) => c.slug === product.category);
  const skus = new Set(product.variants.map((v) => v.sku));
  const inBundles = catalog.bundles.filter((b) =>
    b.items.some((i) => skus.has(i.sku)),
  );
  const left = variant.available ?? 0;
  return (
    <div>
      <nav className="mb-4 text-sm text-fg-subtle">
        <Link to="/" className="hover:text-brand">
          Home
        </Link>{' '}
        /{' '}
        <Link to={`/c/${product.category}`} className="hover:text-brand">
          {aisle?.title}
        </Link>{' '}
        / {product.title}
      </nav>
      <div className="grid gap-8 md:grid-cols-2">
        <img
          src={product.image}
          alt={product.title}
          className="w-full rounded-token-lg border border-border-token bg-surface shadow-sm"
        />
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="blue">{product.brand}</Badge>
            <Badge>{levelLabel[product.level]}</Badge>
          </div>
          <h1 className="mt-3 text-3xl font-bold leading-tight">
            {product.title}
          </h1>
          <p className="mt-2 text-lg text-fg-muted">{product.summary}</p>
          <div className="mt-5 text-2xl">
            <Price cents={variant.price} was={variant.compareAtPrice} />
          </div>
          {product.variants.length > 1 ? (
            <fieldset className="mt-5">
              <legend className="mb-2 text-sm font-semibold">Choose</legend>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v.sku}
                    onClick={() => setSku(v.sku)}
                    className={`rounded-token px-3 py-2 text-sm ring-1 ring-inset ${v.sku === variant.sku ? 'bg-blue-50 font-semibold text-brand ring-brand' : 'ring-border-token hover:bg-slate-50'} ${(v.available ?? 0) <= 0 ? 'opacity-50' : ''}`}
                  >
                    {v.title}
                  </button>
                ))}
              </div>
            </fieldset>
          ) : null}
          <div className="mt-5 flex items-center gap-3">
            <StockBadge available={left} />
            <span className="text-xs text-fg-subtle">SKU {variant.sku}</span>
          </div>
          <div className="mt-5 flex items-center gap-3">
            <select
              aria-label="Quantity"
              className="rounded-token border border-border-token px-3 py-2.5 text-sm"
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
            >
              {Array.from(
                { length: Math.max(1, Math.min(10, left)) },
                (_, i) => (
                  <option key={i + 1}>{i + 1}</option>
                ),
              )}
            </select>
            <Button
              className="flex-1 py-3"
              disabled={left <= 0}
              onClick={() => add({ sku: variant.sku, quantity })}
            >
              {left > 0 ? 'Add to cart' : 'Out of stock'}
            </Button>
          </div>
          <p className="mt-6 leading-relaxed text-fg-muted">
            {product.description}
          </p>
          <h2 className="mt-6 font-semibold">Specs</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-fg-muted">
            {product.specs.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </div>
      {inBundles.length ? (
        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-bold">Also in these bundles</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {inBundles.map((b) => (
              <BundleCard key={b.slug} bundle={b} catalog={catalog} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
