import { t } from '../i18n.ts';
// Compare up to three products side by side.

import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Breadcrumbs, Button, Spinner, StockLine } from '../components/ui.tsx';
import { levelLabel, money } from '../domain/format.ts';
import { useStore } from '../store.tsx';

export function ComparePage() {
  const { catalog, compare, toggleCompare, add } = useStore();
  if (!catalog) return <Spinner />;
  const items = compare
    .map((s) => catalog.products.find((p) => p.slug === s))
    .filter((p) => !!p);
  const rows: [string, (i: number) => React.ReactNode][] = [
    [
      'Price',
      (i) => (
        <span className="font-semibold text-ink">
          {money(Math.min(...items[i].variants.map((v) => v.price)))}
        </span>
      ),
    ],
    [
      'Stock',
      (i) => (
        <StockLine
          available={items[i].variants.reduce(
            (n, v) => n + (v.available ?? 0),
            0,
          )}
        />
      ),
    ],
    ['Brand', (i) => items[i].brand],
    ['Level', (i) => t(levelLabel[items[i].level])],
    ['Options', (i) => items[i].variants.map((v) => v.title).join(', ')],
    [
      'Code',
      (i) => (
        <span className="font-mono text-xs">
          {items[i].variants.map((v) => v.sku).join(', ')}
        </span>
      ),
    ],
    ...Array.from(
      { length: Math.max(0, ...items.map((p) => p.specs.length)) },
      (_, k): [string, (i: number) => React.ReactNode] => [
        k ? '' : 'Specs',
        (i) => items[i].specs[k] ?? '',
      ],
    ),
  ];
  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <Breadcrumbs items={[['Home', '/'], ['Compare']]} />
      <h1 className="text-[34px] font-semibold text-ink">{t('Compare')}</h1>
      {!items.length ? (
        <p className="mt-6 text-fg-muted">
          {t(
            'Tick “Compare” on up to three products to see them side by side.',
          )}{' '}
          <Link to="/shop" className="font-semibold text-ink underline">
            {t('Browse the shop')}
          </Link>
        </p>
      ) : (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr>
                <th className="w-40" />
                {items.map((p) => (
                  <th
                    key={p.slug}
                    className="px-4 pb-6 text-left align-top font-normal"
                  >
                    <img
                      src={p.image}
                      alt=""
                      className="aspect-square w-full max-w-[220px] rounded-token-lg bg-tint object-contain p-4"
                    />
                    <Link
                      to={`/p/${p.slug}`}
                      className="mt-3 block font-medium text-ink hover:text-brand"
                    >
                      {p.title}
                    </Link>
                    <div className="mt-3 flex gap-2">
                      <Button
                        kind="accent"
                        className="min-h-9 px-3"
                        onClick={() =>
                          add({ sku: p.variants[0].sku, quantity: 1 })
                        }
                      >
                        <Icon name="bag" className="h-4 w-4" /> {t('Add')}
                      </Button>
                      <Button
                        kind="secondary"
                        className="min-h-9 px-3"
                        onClick={() => toggleCompare(p.slug)}
                      >
                        {t('Remove')}
                      </Button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-token border-t border-border-token">
              {rows.map(([label, cell], r) => (
                <tr key={r}>
                  <th className="py-3 pr-4 text-left align-top font-medium text-ink">
                    {label ? t(label) : ''}
                  </th>
                  {items.map((p, i) => (
                    <td
                      key={p.slug}
                      className="px-4 py-3 align-top text-fg-muted"
                    >
                      {cell(i)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
