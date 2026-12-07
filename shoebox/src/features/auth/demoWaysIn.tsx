// The live demo's sign-in panel (DEMO_MODE=true on the server; nothing shows
// in a cloned Shoebox). Three ways in:
//   Look around              signs in as the shared demo-viewer login
//   Try as manager           signs in as the shared demo-manager login
//   Create your own account  opens sign-up (only when DEMO_ALLOW_SIGN_UP=true)
// The two demo logins are signed in on the server (app/api/demo-login): their
// passwords are in the server's environment, never in this page or bundle.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Spinner } from '@/components/ui';
import { ROUTES } from '@/routes';
import { useAppDispatch } from '@/app/hooks';
import {
  useDemoLoginMutation,
  useGetInboxConfigQuery,
} from '@/services/portalApi';
import { signedIn } from './slice';

/** The server writes <meta name="shoebox-demo" content="on"> in demo mode. */
export function isDemoPage(): boolean {
  return (
    typeof document !== 'undefined' &&
    document
      .querySelector('meta[name="shoebox-demo"]')
      ?.getAttribute('content') === 'on'
  );
}

export function DemoWaysIn() {
  return isDemoPage() ? <DemoPanel /> : null;
}

function DemoPanel() {
  const config = useGetInboxConfigQuery();
  const [demoLogin, state] = useDemoLoginMutation();
  const dispatch = useAppDispatch();
  const [who, setWho] = useState<'viewer' | 'manager' | null>(null);
  const demo = config.data?.demo;
  if (!demo?.on) return null;

  const signIn = async (as: 'viewer' | 'manager') => {
    setWho(as);
    try {
      const res = await demoLogin({ who: as }).unwrap();
      dispatch(signedIn({ token: res.bearerToken, userId: res.userId }));
    } catch {
      /* shown below */
    }
  };

  return (
    <div className="mb-6 space-y-3" data-testid="demo-ways-in">
      <Alert kind="info">
        Live demo. Shared data goes back to its starting state every night.
      </Alert>
      <Button
        block
        onClick={() => void signIn('viewer')}
        disabled={state.isLoading}
      >
        {state.isLoading && who === 'viewer' ? <Spinner /> : 'Look around'}
      </Button>
      <p className="-mt-1 text-center text-xs text-fg-muted">
        View only: Mia's office, every client's invoices, change nothing.
      </p>
      <Button
        block
        variant="secondary"
        onClick={() => void signIn('manager')}
        disabled={state.isLoading}
      >
        {state.isLoading && who === 'manager' ? <Spinner /> : 'Try as manager'}
      </Button>
      <p className="-mt-1 text-center text-xs text-fg-muted">
        Work as Mia: answer the invoice that waits, write to clients, match bank
        lines. Nothing can be deleted, uploaded or sent outside the demo.
      </p>
      {demo.allowSignUp ? (
        <Link
          to={ROUTES.SIGN_UP}
          className="block text-center text-sm font-medium text-brand hover:underline"
        >
          Create your own account
        </Link>
      ) : (
        <p className="text-center text-xs text-fg-subtle">
          Create your own account: not open yet.
        </p>
      )}
      {state.isError && (
        <Alert kind="error">The demo sign-in failed. Please try again.</Alert>
      )}
      <div className="pt-2 text-center text-xs text-fg-subtle">
        or sign in with your own login
      </div>
    </div>
  );
}
