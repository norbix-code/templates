import { Link } from 'react-router-dom';
import { NOUNS, t, tn } from '../i18n.ts';
import { money } from '../domain/format.ts';
import { findVariant } from '../domain/pricing.ts';
import type { BuildPart, Catalog } from '../domain/types.ts';
import { useStore } from '../store.tsx';
import { Icon } from './Icon.tsx';
import { Button, StockLine } from './ui.tsx';
// "What you need": a project's parts with live prices and stock. One + adds
// one line; "Add all" adds every line that can be had. When a part is sold
// out, the first alternative in stock takes its place. Prices are only shown
// here: the server prices the cart again.

type Found = NonNullable<ReturnType<typeof findVariant>>;

const inStock = (f: Found | undefined) => (f?.variant.available ?? 0) > 0;

interface Line {
  part: BuildPart;
  main: Found;
  alternatives: Found[];
  /** What "Add all" adds: the part, or an alternative when it is sold out. */
  pick: Found | undefined;
}

export function linesOf(catalog: Catalog, parts: BuildPart[]): Line[] {
  return parts.flatMap((part) => {
    const main = findVariant(catalog, part.sku);
    if (!main) return [];
    const alternatives = part.alternatives
      .map((sku) => findVariant(catalog, sku))
      .filter((x): x is Found => !!x);
    const pick = inStock(main) ? main : alternatives.find(inStock);
    return [{ part, main, alternatives, pick }];
  });
}

function AddButton({
  sku,
  quantity,
  disabled,
}: {
  sku: string;
  quantity: number;
  disabled: boolean;
}) {
  const { add } = useStore();
  return (
    <button
      aria-label={t('Add to cart')}
      disabled={disabled}
      onClick={() => add({ sku, quantity })}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border-token text-ink hover:border-ink disabled:opacity-40"
    >
      <Icon name="plus" className="h-4 w-4" />
    </button>
  );
}

export function PartsPanel({
  catalog,
  parts,
  title = 'What you need',
}: {
  catalog: Catalog;
  parts: BuildPart[];
  title?: string;
}) {
  const { add } = useStore();
  const lines = linesOf(catalog, parts);
  const total = lines.reduce(
    (n, l) => n + (l.pick ?? l.main).variant.price * l.part.quantity,
    0,
  );
  const ready = lines.filter((l) => l.pick);
  return (
    <div className="rounded-token-lg border border-border-token bg-surface p-5">
      <h2 className="font-display text-lg font-semibold text-ink">
        {t(title)}
      </h2>
      <ul className="mt-4 divide-y divide-border-token">
        {lines.map(({ part, main, alternatives, pick }) => {
          const swapped = pick && pick !== main;
          return (
            <li key={part.sku} className="py-3">
              <div className="flex items-center gap-3">
                <Link
                  to={`/p/${main.product.slug}`}
                  className="relative h-14 w-14 shrink-0 rounded-token-sm bg-tint p-1"
                >
                  <img
                    src={main.product.image}
                    alt=""
                    className="h-full w-full object-contain"
                    loading="lazy"
                  />
                  {part.quantity > 1 ? (
                    <span className="absolute -right-1.5 -top-1.5 rounded-full bg-ink px-1.5 text-[11px] font-semibold text-white">
                      ×{part.quantity}
                    </span>
                  ) : null}
                </Link>
                <div className="min-w-0 flex-1 text-sm">
                  <Link
                    to={`/p/${main.product.slug}`}
                    className="line-clamp-2 font-medium text-ink hover:text-brand"
                  >
                    {main.product.title}
                  </Link>
                  <p className="text-xs text-fg-subtle">
                    {main.variant.title} ·{' '}
                    {part.quantity > 1
                      ? `${part.quantity} × ${money(main.variant.price)}`
                      : money(main.variant.price)}
                  </p>
                  <StockLine available={main.variant.available} />
                </div>
                <AddButton
                  sku={main.variant.sku}
                  quantity={part.quantity}
                  disabled={!inStock(main)}
                />
              </div>
              {alternatives.length ? (
                <div
                  className={`mt-2 rounded-token-sm px-3 py-2 text-xs ${swapped ? 'bg-info-bg text-info-fg' : 'bg-soft text-fg-muted'}`}
                >
                  <p className="font-semibold">
                    {swapped
                      ? t('Sold out, this works too:')
                      : t('Also works:')}
                  </p>
                  <ul className="mt-1 space-y-1">
                    {alternatives.map((alt) => (
                      <li
                        key={alt.variant.sku}
                        className="flex items-center gap-2"
                      >
                        <Link
                          to={`/p/${alt.product.slug}`}
                          className="min-w-0 flex-1 truncate hover:text-brand"
                        >
                          {alt.product.title} · {alt.variant.title}
                        </Link>
                        <span className="shrink-0 font-medium">
                          {money(alt.variant.price)}
                        </span>
                        <button
                          aria-label={t('Add to cart')}
                          disabled={!inStock(alt)}
                          onClick={() =>
                            add({
                              sku: alt.variant.sku,
                              quantity: part.quantity,
                            })
                          }
                          className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-current disabled:opacity-40"
                        >
                          <Icon name="plus" className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex items-center justify-between border-t border-border-token pt-4 text-sm">
        <span className="text-fg-muted">{tn(lines.length, ...NOUNS.part)}</span>
        <span className="font-semibold text-ink">{money(total)}</span>
      </div>
      <Button
        kind="accent"
        className="mt-4 w-full"
        disabled={!ready.length}
        onClick={() =>
          ready.forEach((l) =>
            add({ sku: l.pick!.variant.sku, quantity: l.part.quantity }),
          )
        }
      >
        <Icon name="bag" className="h-4 w-4" />{' '}
        {ready.length === lines.length
          ? t('Add all to cart')
          : t('Add the {n} in stock', { n: ready.length })}
      </Button>
      <p className="mt-3 text-xs text-fg-subtle">
        {t('Already have some of it? Add only what you are missing.')}
      </p>
    </div>
  );
}
