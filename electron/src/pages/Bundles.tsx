import { t } from '../i18n.ts';
import { Link, useParams } from 'react-router-dom';
import { BundleCard } from '../components/Cards.tsx';
import { Icon } from '../components/Icon.tsx';
import { Breadcrumbs, Price, Spinner, StockLine } from '../components/ui.tsx';
import { levelLabel, money } from '../domain/format.ts';
import { bundleListValue, findVariant } from '../domain/pricing.ts';
import { useStore } from '../store.tsx';

export function BundlesPage() {
  const { catalog } = useStore();
  if (!catalog) return <Spinner />;
  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <Breadcrumbs items={[['Home', '/'], ['Bundles']]} />
      <h1 className="text-[34px] font-semibold text-ink sm:text-[40px]">
        {t('Bundles: buy one and start')}
      </h1>
      <p className="mt-2 max-w-2xl text-fg-muted">
        {t(
          'Each bundle is a first project: a board and the parts it needs, checked to work together, for less than the parts cost one by one. Everything ships in one parcel.',
        )}
      </p>
      <div className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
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
      <p className="py-24 text-center text-fg-muted">
        {t('This bundle is not sold any more.')}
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
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <Breadcrumbs
        items={[['Home', '/'], ['Bundles', '/bundles'], [bundle.title]]}
      />
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
        <div className="relative overflow-hidden rounded-[24px] bg-tint lg:sticky lg:top-28 lg:self-start">
          <img
            src={bundle.image}
            alt={bundle.title}
            className="aspect-square w-full object-contain p-[6%]"
          />
          <span className="absolute left-5 top-5 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-white">
            {t('Save')} {money(value - bundle.price)}
          </span>
        </div>
        <div>
          <p className="eyebrow">
            {t('Bundle ·')} {t(levelLabel[bundle.level])} ·{' '}
            {bundle.items.length} {t('parts')}
          </p>
          <h1 className="mt-2 text-[30px] font-semibold leading-tight text-ink sm:text-[34px]">
            {bundle.title}
          </h1>
          <p className="mt-3 text-fg-muted">{bundle.promise}</p>
          <div className="mt-5">
            <Price cents={bundle.price} was={value} size="lg" />
            <span className="ml-3 text-xs text-fg-subtle">
              {t('parts one by one')} {money(value)}
            </span>
          </div>
          <div className="mt-5">
            <StockLine available={canSell} />
          </div>
          <button
            disabled={canSell <= 0}
            onClick={() => add({ bundle: bundle.slug, quantity: 1 })}
            className="mt-6 flex h-12 w-full items-center justify-between rounded-token bg-accent px-5 font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
          >
            <span className="flex items-center gap-2">
              <Icon name="bag" className="h-5 w-5" />{' '}
              {canSell > 0
                ? t('Add the bundle to the cart')
                : t('A part is out of stock')}
            </span>
            <span className="hidden border-l border-white/30 pl-4 sm:inline">
              {money(bundle.price)}
            </span>
          </button>
          <p className="mt-6 leading-relaxed text-fg-muted">
            {bundle.description}
          </p>
          <h2 className="mt-8 text-xl font-semibold text-ink">
            {t('In the box')}
          </h2>
          <ul className="mt-3 divide-y divide-border-token border-y border-border-token">
            {bundle.items.map((i) => {
              const found = findVariant(catalog, i.sku);
              return (
                <li
                  key={i.sku}
                  className="flex items-center gap-4 py-3 text-sm"
                >
                  <img
                    src={found?.product.image}
                    alt=""
                    className="h-16 w-16 rounded-token bg-tint object-contain p-1"
                  />
                  <div className="flex-1">
                    <Link
                      to={`/p/${found?.product.slug}`}
                      className="font-medium text-ink hover:text-brand"
                    >
                      {i.quantity > 1 ? `${i.quantity} × ` : ''}
                      {found?.product.title}
                    </Link>
                    <p className="font-mono text-[11px] text-fg-subtle">
                      {i.sku} · {found?.variant.title}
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
