// Clean-room layouts. Original markup (see components/ui.tsx for the
// licensing note).

import { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { HomeIcon, UserIcon, BellIcon, SignOutIcon } from './icons';
import { ROUTES } from '@/routes';
import { useAppDispatch } from '@/app/hooks';
import { APP_TAGLINE } from '@/config/app';
import { WordMark } from './WordMark';
import { useWho } from '@/features/clinic/hooks/useWho';
import { reset } from '@/features/auth/slice';
import { useLogoutMutation } from '@/services/norbix';
import { AiChatLauncher } from '@/features/aiChat/launcher';
import { isDemoPage } from '@/features/auth/demoWaysIn';

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-app px-4">
      <div className="w-full max-w-md rounded-token-lg bg-surface p-8 shadow-lg">
        <div className="mb-6 flex flex-col items-center gap-1">
          <WordMark size="lg" />
          <span className="text-sm text-fg-muted">{APP_TAGLINE}</span>
        </div>
        {children}
      </div>
    </div>
  );
}

// The menu of this app. The starter's account pages (Profile, Security,
// Preferences) still exist at their addresses but are not in the menu.
const NAV_RECEPTION = [
  { to: ROUTES.HOME, label: 'Week', icon: HomeIcon },
  { to: ROUTES.OWNERS, label: 'Owners', icon: UserIcon },
  { to: ROUTES.OFFERS, label: 'Offers', icon: BellIcon },
];
const NAV_VET = [
  { to: ROUTES.HOME, label: 'Week', icon: HomeIcon },
  { to: ROUTES.OWNERS, label: 'Owners', icon: UserIcon },
];

export function AppLayout({
  children,
  wide,
}: {
  children: ReactNode;
  /** A wider content column (the clinic pages). */
  wide?: boolean;
}) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [logout] = useLogoutMutation();
  const who = useWho();
  const nav = !who
    ? []
    : who.role === 'reception' ||
        who.role === 'manager' ||
        who.role === 'viewer'
      ? NAV_RECEPTION
      : who.role === 'vet'
        ? NAV_VET
        : [];

  const handleSignOut = async () => {
    try {
      await logout().unwrap();
    } catch {
      /* ignore network errors on sign-out */
    }
    dispatch(reset());
    navigate(ROUTES.SIGN_IN);
  };

  return (
    <div className="flex min-h-screen flex-col bg-app md:flex-row">
      {/* Phone width: a slim top bar instead of the sidebar. */}
      <header className="flex items-center justify-between border-b border-border-token bg-surface px-4 py-3 md:hidden">
        <WordMark />
        <button
          type="button"
          onClick={handleSignOut}
          className="text-sm font-medium text-fg-muted"
        >
          Sign out
        </button>
      </header>
      {nav.length > 1 && (
        <nav className="flex gap-1 border-b border-border-token bg-surface px-2 md:hidden">
          {nav.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === ROUTES.HOME}
              className={({ isActive }) =>
                [
                  '-mb-px border-b-2 px-3 py-2 text-sm font-medium',
                  isActive
                    ? 'border-brand text-brand'
                    : 'border-transparent text-fg-muted',
                ].join(' ')
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      )}
      <aside className="hidden w-60 flex-col border-r border-border-token bg-surface md:flex">
        <div className="px-6 py-5" data-testid="sidebar-brand">
          <WordMark />
          <span className="block text-xs text-fg-muted">{APP_TAGLINE}</span>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {nav.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === ROUTES.HOME}
              className={({ isActive }) =>
                [
                  'flex items-center gap-3 rounded-token px-3 py-2 text-sm font-medium',
                  isActive
                    ? 'bg-brand/10 text-brand'
                    : 'text-fg-muted hover:bg-app',
                ].join(' ')
              }
            >
              <Icon className="h-5 w-5" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="m-3">
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex w-full items-center gap-3 rounded-token px-3 py-2 text-sm font-medium text-fg-muted hover:bg-app"
          >
            <SignOutIcon className="h-5 w-5" />
            Sign out
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
        <div className={`mx-auto ${wide ? 'max-w-5xl' : 'max-w-3xl'}`}>
          {isDemoPage() && who && <DemoStrip role={who.role} />}
          {children}
        </div>
      </main>
      {/* End-user AI chat: renders only when the project turned it on. */}
      <AiChatLauncher />
    </div>
  );
}

const DEMO_LABEL: Partial<Record<string, string>> = {
  viewer: 'You are looking around: view only.',
  manager:
    'You are the demo manager: write visit notes and book visits; nothing can be deleted or sent.',
};

/** In the live demo: which demo login this is, and that data resets nightly. */
function DemoStrip({ role }: { role: string }) {
  return (
    <div
      className="mb-6 rounded-token bg-info-bg px-4 py-2 text-sm text-info-fg"
      data-testid="demo-strip"
    >
      Live demo. {DEMO_LABEL[role] ?? ''} Shared data goes back to its starting
      state every night.
    </div>
  );
}
