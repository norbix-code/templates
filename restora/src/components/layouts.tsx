// Clean-room layouts. Original markup (see components/ui.tsx for the
// licensing note).

import { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { HomeIcon, SignOutIcon } from './icons';
import { ROUTES } from '@/routes';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { selectProjectBranding } from '@/features/project/slice';
import { APP_NAME, APP_SHORT_NAME } from '@/config/app';
import { projectNameOf } from '@/config/projectConfig';
import { useWho } from '@/features/board/hooks/useWho';
import { WordMark } from '@/features/board/components/bits';
import { reset } from '@/features/auth/slice';
import { useLogoutMutation } from '@/services/norbix';
import { AiChatLauncher } from '@/features/aiChat/launcher';
import { isDemoPage } from '@/features/auth/demoWaysIn';

export function AuthLayout({
  children,
  brandName,
  logoUrl,
}: {
  children: ReactNode;
  brandName?: string;
  logoUrl?: string;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-app px-4">
      <div className="w-full max-w-md rounded-token-lg bg-surface p-8 shadow-lg">
        <div className="mb-6 flex flex-col items-center">
          {/* the project's logo, named after the project */}
          {logoUrl && (
            <img src={logoUrl} alt={brandName} className="mb-2 h-10" />
          )}
          {/* The app's own name (src/config/app.ts), not the project's. */}
          <span title={brandName}>
            <WordMark size="xl" />
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}

// The menu of this app. The starter's account pages (Profile, Security,
// Preferences) still exist at their addresses but are not in the menu.
// Ray and the live demo's viewer and manager see the board.
const NAV_OWNER = [{ to: ROUTES.HOME, label: 'Board', icon: HomeIcon }];
const NAV_MECHANIC = [{ to: ROUTES.HOME, label: 'My cards', icon: HomeIcon }];

export function AppLayout({
  children,
  wide,
}: {
  children: ReactNode;
  /** The full width (the board's columns scroll sideways). */
  wide?: boolean;
}) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [logout] = useLogoutMutation();
  const branding = useAppSelector(selectProjectBranding);
  const logoUrl = branding?.logoUrl;
  const projectName = projectNameOf(branding);
  const who = useWho();
  const nav = !who ? [] : who.role === 'mechanic' ? NAV_MECHANIC : NAV_OWNER;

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
        <span title={APP_SHORT_NAME}>
          <WordMark />
        </span>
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
        {/* The project's logo (named after the project) and the app's own name. */}
        <div className="px-6 py-5" data-testid="sidebar-brand">
          {logoUrl && (
            <img
              src={logoUrl}
              alt={projectName ?? ''}
              className="mb-2 h-8 max-w-full object-contain"
            />
          )}
          <span title={APP_NAME}>
            <WordMark />
          </span>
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
        <div className={wide ? '' : 'mx-auto max-w-3xl'}>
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
    'You are the demo manager: move cards, give them to a mechanic or the AI, run an AI parts search; nothing can be deleted.',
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
