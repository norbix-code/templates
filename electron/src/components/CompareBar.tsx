import { t } from '../i18n.ts';
// Compare: up to three products side by side (as electronics shops offer).
// The bar shows while something is ticked; the table is the /compare page.

import { Link, useLocation } from 'react-router-dom';
import { useStore } from '../store.tsx';
import { Icon } from './Icon.tsx';

export function CompareBar() {
  const { compare, catalog, toggleCompare } = useStore();
  const { pathname } = useLocation();
  if (!compare.length || pathname === '/compare' || !catalog) return null;
  const items = compare
    .map((slug) => catalog.products.find((p) => p.slug === slug))
    .filter(Boolean);
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border-token bg-white/95 shadow-[0_-12px_32px_-16px_rgba(11,27,58,.3)] backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-3 sm:px-8">
        <Icon name="compare" className="hidden h-5 w-5 text-brand sm:block" />
        <div className="flex flex-1 gap-2 overflow-x-auto scrollbar-none">
          {items.map((p) => (
            <span
              key={p!.slug}
              className="flex shrink-0 items-center gap-2 rounded-full bg-tint py-1 pl-1 pr-3 text-xs font-medium text-ink"
            >
              <img
                src={p!.image}
                alt=""
                className="h-7 w-7 rounded-full bg-white"
              />
              <span className="max-w-[9rem] truncate">{p!.title}</span>
              <button
                onClick={() => toggleCompare(p!.slug)}
                aria-label={t('Remove {name}', { name: p!.title })}
              >
                <Icon name="close" className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
        <Link
          to="/compare"
          className="inline-flex h-10 shrink-0 items-center rounded-token bg-ink px-4 text-sm font-semibold text-white"
        >
          {t('Compare')} {items.length}
        </Link>
      </div>
    </div>
  );
}
