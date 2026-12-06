import { NOUNS, t, tn } from '../i18n.ts';
// The frame of every page, laid out like the storefront Electron was rebuilt
// from: an announcement bar, a header with the menu left, the word mark in the
// middle and search / account / cart right, and a soft footer with a wave.
// Electronics-shop additions: a mega menu by aisle and live product search.

import { Dialog, DialogPanel } from '@headlessui/react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { money } from '../domain/format.ts';
import { pillarsOnSale } from '../domain/pillars.ts';
import { useStore } from '../store.tsx';
import { CartDrawer } from './CartDrawer.tsx';
import { CompareBar } from './CompareBar.tsx';
import { Icon } from './Icon.tsx';
import { LangSwitch } from './LangSwitch.tsx';

const navLink =
  'flex items-center gap-1 text-[15px] font-medium text-ink hover:text-brand';

function MegaMenu({ onClose }: { onClose: () => void }) {
  const { catalog } = useStore();
  if (!catalog) return null;
  return (
    <div
      className="absolute inset-x-0 top-full z-40 border-y border-border-token bg-white shadow-[0_24px_48px_-24px_rgba(11,27,58,.25)]"
      onMouseLeave={onClose}
    >
      <div className="mx-auto grid max-w-7xl grid-cols-3 gap-10 px-8 py-8">
        {pillarsOnSale(catalog.categories).map((pillar) => {
          const guides = catalog.posts.filter((p) => p.pillar === pillar.id);
          return (
            <div key={pillar.id}>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${pillar.chip}`}
              >
                {t(pillar.verb)}
              </span>
              <p className="mt-3 font-display text-lg font-semibold text-ink">
                {t(pillar.title)}
              </p>
              <ul className="mt-3 space-y-1">
                {pillar.categories.map((slug) => {
                  const c = catalog.categories.find((x) => x.slug === slug);
                  const n = catalog.products.filter(
                    (p) => p.category === slug,
                  ).length;
                  if (!c || !n) return null;
                  return (
                    <li key={slug}>
                      <Link
                        to={`/c/${slug}`}
                        onClick={onClose}
                        className="flex items-baseline justify-between gap-3 rounded-token-sm py-1.5 text-[15px] text-fg hover:text-brand"
                      >
                        {c.title}
                        <span className="text-xs text-fg-subtle">{n}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {guides.length ? (
                <Link
                  to={`/blog?path=${pillar.id}`}
                  onClick={onClose}
                  className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand"
                >
                  {t('{n} guides', { n: guides.length })}{' '}
                  <Icon name="arrow" className="h-4 w-4" />
                </Link>
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="bg-soft">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-8 py-3 text-sm">
          <span className="text-fg-muted">
            {t(
              'Not sure what to pick? A bundle has everything for the first project.',
            )}
          </span>
          <Link
            to="/bundles"
            onClick={onClose}
            className="font-semibold text-accent"
          >
            {t('See the bundles →')}
          </Link>
        </div>
      </div>
    </div>
  );
}

function Search({ onClose }: { onClose: () => void }) {
  const { catalog } = useStore();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = words.length
    ? (catalog?.products ?? [])
        .filter((p) =>
          words.every((w) =>
            `${p.title} ${p.brand} ${p.tags.join(' ')} ${p.variants.map((v) => v.sku).join(' ')}`
              .toLowerCase()
              .includes(w),
          ),
        )
        .slice(0, 6)
    : [];
  return (
    <div className="absolute inset-x-0 top-full z-40 border-y border-border-token bg-white shadow-lg">
      <form
        className="mx-auto max-w-3xl px-5 py-6"
        onSubmit={(e) => {
          e.preventDefault();
          onClose();
          navigate(`/shop?q=${encodeURIComponent(q)}`);
        }}
      >
        <div className="flex items-center gap-3 rounded-token border border-ink px-4">
          <Icon name="search" className="h-5 w-5 text-fg-subtle" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t(
              'Product, brand or code: Pico 2, servo, EL-PI5-8GB…',
            )}
            aria-label={t('Search')}
            className="h-12 flex-1 bg-transparent text-[15px] outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close search')}
            className="text-fg-subtle hover:text-ink"
          >
            <Icon name="close" />
          </button>
        </div>
        {hits.length ? (
          <ul className="mt-3 divide-y divide-border-token">
            {hits.map((p) => (
              <li key={p.slug}>
                <Link
                  to={`/p/${p.slug}`}
                  onClick={onClose}
                  className="flex items-center gap-4 py-2.5 hover:text-brand"
                >
                  <img
                    src={p.image}
                    alt=""
                    className="h-12 w-12 rounded-token-sm bg-tint p-1"
                  />
                  <span className="flex-1 text-sm font-medium">{p.title}</span>
                  <span className="text-sm text-fg-muted">
                    {money(Math.min(...p.variants.map((v) => v.price)))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </form>
    </div>
  );
}

function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { catalog, me } = useStore();
  return (
    <Dialog open={open} onClose={onClose} className="relative z-50 lg:hidden">
      <div className="fixed inset-0 bg-ink/40" aria-hidden="true" />
      <DialogPanel className="fixed inset-y-0 left-0 w-[86%] max-w-sm overflow-y-auto bg-white p-6">
        <div className="mb-6 flex items-center justify-between">
          <span className="wordmark text-3xl">Electron</span>
          <button onClick={onClose} aria-label={t('Close menu')}>
            <Icon name="close" />
          </button>
        </div>
        <nav className="space-y-1 text-[15px]" onClick={onClose}>
          <Link
            to="/blog"
            className="flex justify-between rounded-token px-3 py-3 font-semibold text-brand"
          >
            {t('Projects and guides')} <Icon name="right" />
          </Link>
          <Link
            to="/makers"
            className="flex justify-between rounded-token px-3 py-3 font-semibold text-ink"
          >
            {t('Makers')} <Icon name="right" />
          </Link>
          <Link
            to="/bundles"
            className="flex justify-between rounded-token px-3 py-3 font-semibold text-accent"
          >
            {t('Bundles')} <Icon name="right" />
          </Link>
          {pillarsOnSale(catalog?.categories ?? []).map((pillar) => (
            <div key={pillar.id} className="pt-3">
              <p className="eyebrow px-3 pb-1">{t(pillar.title)}</p>
              {pillar.categories.map((slug) => {
                const c = catalog?.categories.find((x) => x.slug === slug);
                return c ? (
                  <Link
                    key={slug}
                    to={`/c/${slug}`}
                    className="flex justify-between rounded-token px-3 py-2.5 font-medium text-ink hover:bg-soft"
                  >
                    {c.title}{' '}
                    <Icon name="right" className="h-5 w-5 text-fg-subtle" />
                  </Link>
                ) : null;
              })}
            </div>
          ))}
          <Link
            to="/monthly-box"
            className="flex justify-between rounded-token px-3 py-3 font-medium text-ink hover:bg-soft"
          >
            {t('Monthly kit box')}{' '}
            <Icon name="right" className="h-5 w-5 text-fg-subtle" />
          </Link>
          <Link
            to="/account"
            className="mt-4 flex items-center gap-2 border-t border-border-token px-3 pt-5 text-fg-muted"
          >
            <Icon name="user" /> {me.signedIn ? t('My account') : t('Sign in')}
          </Link>
          {me.isStaff ? (
            <Link
              to="/staff"
              className="flex items-center gap-2 px-3 py-3 font-semibold text-accent"
            >
              <Icon name="box" /> {t('Warehouse')}
            </Link>
          ) : null}
        </nav>
        <LangSwitch className="mt-6 w-fit" />
      </DialogPanel>
    </Dialog>
  );
}

const TRUST = [
  ['locker', 'Parcel lockers from €2.99', 'DPD and Omniva, free from €75'],
  ['truck', 'Ships in 1 working day', 'order by 14:00 on weekdays'],
  ['return', '14-day returns', 'unused and in its box'],
  [
    'shield',
    'Original parts, 2-year warranty',
    'from the makers and their distributors',
  ],
];

export function TrustBar({ dark = false }: { dark?: boolean }) {
  return (
    <div
      className={
        dark ? 'bg-ink text-white' : 'border-y border-border-token bg-white'
      }
    >
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-5 py-8 sm:px-8 lg:grid-cols-4">
        {TRUST.map(([icon, title, text]) => (
          <div key={title} className="flex items-start gap-3">
            <span
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${dark ? 'bg-white/10 text-orange-300' : 'bg-tint text-brand'}`}
            >
              <Icon name={icon} />
            </span>
            <div>
              <p
                className={`text-sm font-semibold ${dark ? 'text-white' : 'text-ink'}`}
              >
                {t(title)}
              </p>
              <p
                className={`text-xs ${dark ? 'text-blue-100/80' : 'text-fg-subtle'}`}
              >
                {t(text)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { count, setCartOpen, me, config } = useStore();
  const [panel, setPanel] = useState<'' | 'menu' | 'search'>('');
  const [mobile, setMobile] = useState(false);
  const { pathname } = useLocation();
  const [shownFor, setShownFor] = useState(pathname);
  if (shownFor !== pathname) {
    // A new page closes the open panel.
    setShownFor(pathname);
    setPanel('');
  }
  return (
    <div className="flex min-h-screen flex-col">
      <div className="bg-soft text-[13px] tracking-wide text-ink">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-6 px-5 py-2 sm:justify-between sm:px-8">
          <span className="hidden text-fg-muted sm:block">
            {t('Order by 14:00 · ships the same day')}
          </span>
          <span className="font-semibold uppercase">
            {t('Free delivery to parcel lockers from €75')}
          </span>
          <span className="hidden text-fg-muted sm:block">
            {config?.payments === 'simulated'
              ? t('Demo shop · payments simulated')
              : t('Secure payment')}
          </span>
        </div>
      </div>
      <header className="sticky top-0 z-30 border-b border-border-token bg-white">
        <div className="relative">
          <div className="mx-auto grid h-[72px] max-w-7xl grid-cols-[1fr_auto_1fr] items-center px-5 sm:px-8">
            <nav className="flex items-center gap-7">
              <button
                className="lg:hidden"
                onClick={() => setMobile(true)}
                aria-label={t('Menu')}
              >
                <Icon name="menu" className="h-6 w-6" />
              </button>
              <button
                className={`${navLink} hidden lg:flex`}
                onClick={() => setPanel(panel === 'menu' ? '' : 'menu')}
                onMouseEnter={() => setPanel('menu')}
                aria-expanded={panel === 'menu'}
              >
                {t('Shop')} <Icon name="chevron" className="h-4 w-4" />
              </button>
              <NavLink to="/blog" className={`${navLink} hidden lg:flex`}>
                {t('Projects')}
              </NavLink>
              <NavLink to="/makers" className={`${navLink} hidden lg:flex`}>
                {t('Makers')}
              </NavLink>
              <NavLink to="/bundles" className={`${navLink} hidden lg:flex`}>
                {t('Bundles')}
              </NavLink>
            </nav>
            <Link
              to="/"
              className="wordmark text-[34px] sm:text-[40px]"
              aria-label={t('Electron home')}
            >
              Electron
            </Link>
            <div className="flex items-center justify-end gap-1 sm:gap-3">
              <LangSwitch className="hidden sm:flex" />
              {me.isStaff ? (
                <NavLink
                  to="/staff"
                  className="hidden rounded-full bg-orange-50 px-3 py-1.5 text-sm font-semibold text-accent sm:block"
                >
                  {t('Warehouse')}
                </NavLink>
              ) : null}
              <button
                onClick={() => setPanel(panel === 'search' ? '' : 'search')}
                className="grid h-10 w-10 place-items-center text-ink hover:text-brand"
                aria-label={t('Search')}
              >
                <Icon name="search" />
              </button>
              <Link
                to="/account"
                className="hidden h-10 w-10 place-items-center text-ink hover:text-brand sm:grid"
                aria-label={me.signedIn ? t('My account') : t('Sign in')}
              >
                <Icon name="user" />
              </Link>
              <button
                onClick={() => setCartOpen(true)}
                className="relative grid h-10 w-10 place-items-center text-ink hover:text-brand"
                aria-label={`${t('Cart')}, ${tn(count, ...NOUNS.item)}`}
              >
                <Icon name="bag" />
                {count ? (
                  <span className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-white">
                    {count}
                  </span>
                ) : null}
              </button>
            </div>
          </div>
          {panel === 'menu' ? <MegaMenu onClose={() => setPanel('')} /> : null}
          {panel === 'search' ? <Search onClose={() => setPanel('')} /> : null}
        </div>
      </header>
      <MobileMenu open={mobile} onClose={() => setMobile(false)} />
      <main className="flex-1">{children}</main>
      <footer className="wave-top mt-16 pt-16">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6 border-b border-border-token pb-10">
            <div>
              <div className="wordmark text-[44px]">Electron</div>
              <p className="mt-3 max-w-sm text-sm text-fg-muted">
                {t(
                  'Learn to solder, 3D print your parts, build the project: tools, kits, boards and guides for people who make things.',
                )}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-fg-muted">
                {t('Not sure where to start?')}
              </p>
              <Link
                to="/blog"
                className="mt-2 inline-flex h-11 items-center rounded-token bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-hover"
              >
                {t('Pick a project')}
              </Link>
            </div>
          </div>
          <div className="grid gap-8 py-10 text-sm sm:grid-cols-4">
            <div>
              <p className="font-display text-base font-semibold text-ink">
                {t('Shop')}
              </p>
              <ul className="mt-3 space-y-2 text-fg-muted">
                <li>
                  <Link to="/c/solder-kits" className="hover:text-ink">
                    {t('Solder-it-yourself kits')}
                  </Link>
                </li>
                <li>
                  <Link to="/c/3d-printers" className="hover:text-ink">
                    {t('3D printers')}
                  </Link>
                </li>
                <li>
                  <Link to="/c/filaments" className="hover:text-ink">
                    {t('Filament')}
                  </Link>
                </li>
                <li>
                  <Link to="/c/microcontrollers" className="hover:text-ink">
                    {t('Microcontrollers')}
                  </Link>
                </li>
                <li>
                  <Link to="/blog" className="hover:text-ink">
                    {t('Projects and guides')}
                  </Link>
                </li>
                <li>
                  <Link to="/makers" className="hover:text-ink">
                    {t('Makers and their builds')}
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="font-display text-base font-semibold text-ink">
                {t('Help')}
              </p>
              <ul className="mt-3 space-y-2 text-fg-muted">
                <li>
                  {t(
                    'Delivery: DPD and Omniva parcel lockers €2.99, courier €4.99, free from €75',
                  )}
                </li>
                <li>{t('Returns: 14 days, unused and in its box')}</li>
                <li>
                  <Link to="/account" className="hover:text-ink">
                    {t('My orders')}
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="font-display text-base font-semibold text-ink">
                {t('Payment')}
              </p>
              <p className="mt-3 text-fg-muted">
                {t(
                  'Card or bank link through Norbix Payments (Montonio or Neopay).',
                )}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {['Visa', 'Mastercard', 'Bank link', 'Apple Pay'].map((m) => (
                  <span
                    key={m}
                    className="rounded-token-sm border border-border-token bg-white px-2 py-1 text-xs font-semibold text-fg-muted"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <p className="font-display text-base font-semibold text-ink">
                {t('About this shop')}
              </p>
              <p className="mt-3 text-fg-muted">
                {t(
                  'An open-source example built on Norbix: its own shop instead of a hosted platform.',
                )}{' '}
                <a
                  className="text-brand underline"
                  href="https://github.com/norbix-code/templates/tree/main/electron"
                >
                  {t('Code on GitHub')}
                </a>
              </p>
            </div>
          </div>
          <p className="border-t border-border-token py-6 text-xs text-fg-subtle">
            {t('© 2026 Electron, an example shop.')}{' '}
            {config?.payments === 'simulated'
              ? t(
                  'Payments are simulated and emails go to a sandbox: nothing is charged or shipped.',
                )
              : ''}
          </p>
        </div>
      </footer>
      <CartDrawer />
      <CompareBar />
    </div>
  );
}
