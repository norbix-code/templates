// The frame of every page: the word mark, the aisles, search, account and the cart.

import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useStore } from '../store.tsx';
import { CartDrawer } from './CartDrawer.tsx';

const AISLES = [
  ['microcontrollers', 'Microcontrollers'],
  ['single-board-computers', 'Raspberry Pi'],
  ['sensors', 'Sensors'],
  ['motors-robotics', 'Robotics'],
  ['learning-kits', 'Learning kits'],
  ['accessories', 'Accessories'],
];

export function Layout({ children }: { children: ReactNode }) {
  const { count, setCartOpen, me, config } = useStore();
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen flex-col">
      {config?.payments === 'simulated' ? (
        <div className="bg-slate-900 px-4 py-1.5 text-center text-xs text-slate-200">
          Example shop built on Norbix · payments are simulated, emails go to a
          sandbox · nothing is charged or shipped
        </div>
      ) : null}
      <header className="sticky top-0 z-30 border-b border-border-token bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <Link
            to="/"
            className="wordmark text-3xl sm:text-4xl"
            aria-label="Electron home"
          >
            Electron
          </Link>
          <form
            className="ml-2 hidden flex-1 md:block"
            onSubmit={(e) => {
              e.preventDefault();
              navigate(`/shop?q=${encodeURIComponent(q)}`);
            }}
          >
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search Arduino, Raspberry Pi 5, servo…"
              aria-label="Search"
              className="w-full max-w-md rounded-full border border-border-token bg-app px-4 py-2 text-sm focus:border-brand focus:outline-none"
            />
          </form>
          <nav className="ml-auto flex items-center gap-1 text-sm font-medium">
            {me.isStaff ? (
              <NavLink
                to="/staff"
                className="rounded-token px-3 py-2 text-accent hover:bg-orange-50"
              >
                Warehouse
              </NavLink>
            ) : null}
            <NavLink
              to="/account"
              className="rounded-token px-3 py-2 text-fg-muted hover:bg-slate-100 hover:text-fg"
            >
              {me.signedIn ? me.firstName || 'Account' : 'Sign in'}
            </NavLink>
            <button
              onClick={() => setCartOpen(true)}
              className="relative rounded-token bg-brand px-3 py-2 text-brand-fg hover:bg-brand-hover"
              aria-label={`Cart, ${count} items`}
            >
              Cart
              {count ? (
                <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-bold text-white">
                  {count}
                </span>
              ) : null}
            </button>
          </nav>
        </div>
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 text-sm">
          <NavLink
            to="/bundles"
            className={({ isActive }) =>
              `whitespace-nowrap rounded-full px-3 py-1.5 font-semibold ${isActive ? 'bg-accent text-white' : 'bg-orange-50 text-accent hover:bg-orange-100'}`
            }
          >
            Bundles
          </NavLink>
          {AISLES.map(([slug, title]) => (
            <NavLink
              key={slug}
              to={`/c/${slug}`}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-full px-3 py-1.5 ${isActive ? 'bg-brand text-white' : 'text-fg-muted hover:bg-slate-100'}`
              }
            >
              {title}
            </NavLink>
          ))}
          <NavLink
            to="/monthly-box"
            className={({ isActive }) =>
              `whitespace-nowrap rounded-full px-3 py-1.5 ${isActive ? 'bg-brand text-white' : 'text-fg-muted hover:bg-slate-100'}`
            }
          >
            Monthly kit box
          </NavLink>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        {children}
      </main>
      <footer className="border-t border-border-token bg-surface">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 text-sm text-fg-muted sm:grid-cols-3">
          <div>
            <div className="wordmark text-2xl">Electron</div>
            <p className="mt-2">
              Boards, sensors, robot parts and learning kits for makers,
              students and schools.
            </p>
          </div>
          <div>
            <p className="font-semibold text-fg">Delivery</p>
            <p className="mt-2">
              DPD and Omniva parcel lockers in Lithuania €2.99, courier in the
              EU €4.99, free from €75.
            </p>
          </div>
          <div>
            <p className="font-semibold text-fg">About this shop</p>
            <p className="mt-2">
              An open-source example: its own shop on Norbix instead of a hosted
              platform. Code:{' '}
              <a
                className="text-brand underline"
                href="https://github.com/norbix-code/templates/tree/main/electron"
              >
                github.com/norbix-code/templates
              </a>
            </p>
          </div>
        </div>
      </footer>
      <CartDrawer />
    </div>
  );
}
