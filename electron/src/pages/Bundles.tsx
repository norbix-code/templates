import { Link, useParams } from 'react-router-dom';
import { BundleCard } from '../components/Cards.tsx';
import {
  Badge,
  Button,
  Price,
  Spinner,
  StockBadge,
} from '../components/ui.tsx';
import { levelLabel, money } from '../domain/format.ts';
import { bundleListValue, findVariant } from '../domain/pricing.ts';
import { useStore } from '../store.tsx';

export function BundlesPage() {
  const { catalog } = useStore();
  if (!catalog) return <Spinner />;
  return (
    <div>
      <h1 className="text-3xl font-bold">Bundles: buy one and start</h1>
      <p className="mt-2 max-w-3xl text-fg-muted">
        Each bundle is a first project: parts that work together, checked by us,
        at less than the parts cost one by one. Everything is in stock together,
        so it ships as one parcel.
      </p>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {catalog.bundles.map((b) => (
          <BundleCard key={b.slug} bundle={b} catalog={catalog} />
        ))}
      </div>
    </div>
  );
}

export function BundlePage() {
  const { slug } = useParams();
  const { catalog, add } = useStore();
  if (!catalog) return <Spinner />;
  const bundle = catalog.bundles.find((b) => b.slug === slug);
  if (!bundle)
    return (
      <p className="py-20 text-center text-fg-muted">
        This bundle is not sold any more.
      </p>
    );
  const value = bundleListValue(catalog, bundle);
  // A bundle can be sold as often as its scarcest part allows.
  const canSell = Math.min(
    ...bundle.items.map((i) =>
      Math.floor(
        (findVariant(catalog, i.sku)?.variant.available ?? 0) / i.quantity,
      ),
    ),
  );
  return (
    <div>
      <nav className="mb-4 text-sm text-fg-subtle">
        <Link to="/" className="hover:text-brand">
          Home
        </Link>{' '}
        /{' '}
        <Link to="/bundles" className="hover:text-brand">
          Bundles
        </Link>{' '}
        / {bundle.title}
      </nav>
      <div className="grid gap-8 md:grid-cols-2">
        <img
          src={bundle.image}
          alt={bundle.title}
          className="w-full rounded-token-lg border border-orange-200 shadow-sm"
        />
        <div>
          <div className="flex gap-2">
            <Badge tone="orange">Bundle</Badge>
            <Badge>{levelLabel[bundle.level]}</Badge>
          </div>
          <h1 className="mt-3 text-3xl font-bold">{bundle.title}</h1>
          <p className="mt-2 text-lg text-fg-muted">{bundle.promise}</p>
          <div className="mt-5 flex items-center gap-3 text-2xl">
            <Price cents={bundle.price} was={value} />
            <span className="rounded-full bg-accent px-3 py-1 text-sm font-bold text-white">
              Save {money(value - bundle.price)}
            </span>
          </div>
          <div className="mt-4">
            <StockBadge available={canSell} />
          </div>
          <Button
            kind="accent"
            className="mt-5 w-full py-3"
            disabled={canSell <= 0}
            onClick={() => add({ bundle: bundle.slug, quantity: 1 })}
          >
            {canSell > 0
              ? 'Add the bundle to the cart'
              : 'A part is out of stock'}
          </Button>
          <p className="mt-6 leading-relaxed text-fg-muted">
            {bundle.description}
          </p>
          <h2 className="mt-6 font-semibold">In the box</h2>
          <ul className="mt-2 divide-y divide-border-token rounded-token-lg border border-border-token bg-surface">
            {bundle.items.map((i) => {
              const found = findVariant(catalog, i.sku);
              return (
                <li key={i.sku} className="flex items-center gap-3 p-3 text-sm">
                  <img
                    src={found?.product.image}
                    alt=""
                    className="h-12 w-16 rounded-token object-cover"
                  />
                  <div className="flex-1">
                    <Link
                      to={`/p/${found?.product.slug}`}
                      className="font-medium hover:text-brand"
                    >
                      {i.quantity} × {found?.product.title}
                    </Link>
                    <p className="text-xs text-fg-subtle">
                      {found?.variant.title}
                    </p>
                  </div>
                  <span className="text-fg-muted">
                    {money((found?.variant.price ?? 0) * i.quantity)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
