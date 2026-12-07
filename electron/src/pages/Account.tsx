import { NOUNS, t, tn } from '../i18n.ts';
// Account: sign in / create an account (Norbix Membership), then the
// customer's orders and their Monthly kit box.

import { useCallback, useEffect, useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { api } from '../api.ts';
import {
  Badge,
  Button,
  Card,
  Field,
  inputClass,
  Notice,
  Spinner,
  STATUS_TONE,
} from '../components/ui.tsx';
import { formatDate, money, statusLabel } from '../domain/format.ts';
import { shownStatus } from '../domain/orders.ts';
import type { OrderView } from '../domain/types.ts';
import { useStore } from '../store.tsx';
import { LangSwitch } from '../components/LangSwitch.tsx';
import { OrderView_ } from './Order.tsx';

interface Subscription {
  id: string;
  status: string;
  price: number;
  nextBoxAt?: string;
  boxes: number;
  delivery: string;
}

function SignIn() {
  const { refreshMe, config } = useStore();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'sign-in' | 'register' | 'reset'>('sign-in');
  const [form, setForm] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
  });
  const [terms, setTerms] = useState(false);
  const [message, setMessage] = useState<{
    tone: 'error' | 'success';
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const set =
    (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm({ ...form, [k]: e.target.value });

  const ways = config?.waysIn;
  async function demoWayIn(who: 'viewer' | 'manager') {
    setBusy(true);
    setMessage(null);
    try {
      await api('/api/auth/demo', { who });
      await refreshMe();
      navigate('/staff');
    } catch (err) {
      setMessage({ tone: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      if (mode === 'reset') {
        await api('/api/auth/reset', { email: form.email });
        setMessage({
          tone: 'success',
          text: 'If there is an account with this email, a reset link is on its way.',
        });
      } else {
        await api(
          mode === 'register' ? '/api/auth/register' : '/api/auth/sign-in',
          { ...form, acceptedTerms: terms },
        );
        await refreshMe();
        const next = params.get('next');
        if (next?.startsWith('/')) navigate(next);
      }
    } catch (err) {
      setMessage({ tone: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-5 px-5 py-14">
      {config?.demo ? (
        <Card className="space-y-3 border-amber-200 bg-amber-50 p-6">
          <p className="font-semibold text-ink">
            {t(
              'Live demo. Shared data goes back to its starting state every night.',
            )}
          </p>
          <p className="text-sm text-fg-muted">
            {t(
              'The shop needs no sign-in: browse, fill a cart and check out as a guest. To see the warehouse side, pick one:',
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              kind="secondary"
              disabled={busy || !ways?.viewer}
              onClick={() => demoWayIn('viewer')}
            >
              {t('Look around')}
            </Button>
            <Button
              disabled={busy || !ways?.manager}
              onClick={() => demoWayIn('manager')}
            >
              {t('Try as manager')}
            </Button>
          </div>
          {!ways?.signUp ? (
            <p className="text-xs text-fg-subtle">
              {t('Creating an account is switched off in this demo.')}
            </p>
          ) : null}
        </Card>
      ) : null}
      <Card className="p-6">
        <h1 className="text-[28px] font-semibold text-ink">
          {mode === 'register'
            ? t('Create an account')
            : mode === 'reset'
              ? t('Forgot your password?')
              : t('Sign in')}
        </h1>
        <p className="mt-1 text-sm text-fg-muted">
          {t('See your orders, pay a monthly kit box, check out faster.')}
        </p>
        <form onSubmit={submit} className="mt-5 space-y-4">
          {mode === 'register' ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('First name')}>
                <input
                  required
                  className={inputClass}
                  value={form.firstName}
                  onChange={set('firstName')}
                />
              </Field>
              <Field label={t('Last name')}>
                <input
                  required
                  className={inputClass}
                  value={form.lastName}
                  onChange={set('lastName')}
                />
              </Field>
            </div>
          ) : null}
          <Field label={t('Email')}>
            <input
              required
              type="email"
              className={inputClass}
              value={form.email}
              onChange={set('email')}
              autoComplete="email"
            />
          </Field>
          {mode !== 'reset' ? (
            <Field
              label={t('Password')}
              hint={
                mode === 'register' ? t('At least 12 characters') : undefined
              }
            >
              <input
                required
                type="password"
                className={inputClass}
                value={form.password}
                onChange={set('password')}
                autoComplete={
                  mode === 'register' ? 'new-password' : 'current-password'
                }
              />
            </Field>
          ) : null}
          {mode === 'register' ? (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                required
                checked={terms}
                onChange={(e) => setTerms(e.target.checked)}
                className="mt-0.5"
              />{' '}
              {t('I accept the terms and the privacy notice.')}
            </label>
          ) : null}
          {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
          <Button type="submit" className="w-full" disabled={busy}>
            {mode === 'register'
              ? t('Create account')
              : mode === 'reset'
                ? t('Email me a reset link')
                : t('Sign in')}
          </Button>
        </form>
        <div className="mt-4 flex justify-between text-sm">
          {ways?.signUp === false ? (
            <span />
          ) : (
            <button
              className="text-brand"
              onClick={() =>
                setMode(mode === 'register' ? 'sign-in' : 'register')
              }
            >
              {mode === 'register'
                ? t('I have an account')
                : t('Create an account')}
            </button>
          )}
          {mode === 'sign-in' ? (
            <button className="text-fg-muted" onClick={() => setMode('reset')}>
              {t('Forgot password?')}
            </button>
          ) : null}
        </div>
      </Card>
    </div>
  );
}

export function Account() {
  const { me, refreshMe } = useStore();
  const [orders, setOrders] = useState<OrderView[] | null>(null);
  const [subs, setSubs] = useState<Subscription[]>([]);
  const load = useCallback(
    () =>
      Promise.all([
        api<OrderView[]>('/api/account/orders').then(setOrders),
        api<Subscription[]>('/api/account/subscriptions').then(setSubs),
      ]),
    [],
  );
  useEffect(() => {
    if (!me.signedIn || me.demoLogin) return;
    api<OrderView[]>('/api/account/orders').then(setOrders, () =>
      setOrders([]),
    );
    api<Subscription[]>('/api/account/subscriptions').then(setSubs, () =>
      setSubs([]),
    );
  }, [me.signedIn, me.demoLogin]);
  if (!me.signedIn) return <SignIn />;
  // A shared demo login is for the Warehouse page: it has no orders of its own.
  if (me.demoLogin)
    return (
      <div className="mx-auto max-w-md space-y-4 px-5 py-14">
        <Notice>
          {t(
            'You are in with a shared demo login. It opens the Warehouse page and has no customer account.',
          )}
        </Notice>
        <div className="flex gap-3">
          <Link to="/staff">
            <Button>{t('Warehouse')}</Button>
          </Link>
          <Button
            kind="secondary"
            onClick={async () => (
              await api('/api/auth/sign-out', {}),
              await refreshMe()
            )}
          >
            {t('Sign out')}
          </Button>
        </div>
      </div>
    );

  async function change(id: string, status: string) {
    await api(`/api/account/subscriptions/${id}`, { status });
    await load();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-5 py-10 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[34px] font-semibold text-ink">
            {t('Hello,')} {me.firstName || me.displayName}
          </h1>
          <p className="text-sm text-fg-muted">{me.email}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-fg-muted">{t('Language')}</span>
          <LangSwitch />
        </div>
        <Button
          kind="secondary"
          onClick={async () => (
            await api('/api/auth/sign-out', {}),
            await refreshMe()
          )}
        >
          {t('Sign out')}
        </Button>
      </div>
      <Card className="p-5">
        <h2 className="text-xl font-semibold text-ink">
          {t('Monthly learning kit box')}
        </h2>
        {subs.filter((s) => s.status !== 'cancelled').length === 0 ? (
          <p className="mt-2 text-sm text-fg-muted">
            {t('No box yet.')}{' '}
            <Link to="/monthly-box" className="font-semibold text-brand">
              {t('A new project every month →')}
            </Link>
          </p>
        ) : (
          subs
            .filter((s) => s.status !== 'cancelled')
            .map((s) => (
              <div
                key={s.id}
                className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div>
                  <Badge tone={STATUS_TONE[s.status]}>{s.status}</Badge>{' '}
                  <span className="ml-2">
                    {money(s.price)} {t('a month ·')}{' '}
                    {tn(s.boxes, ...NOUNS.box)} {t('so far · next box')}{' '}
                    {s.nextBoxAt ? formatDate(s.nextBoxAt) : '—'}
                  </span>
                  <p className="mt-1 text-fg-subtle">{s.delivery}</p>
                </div>
                <div className="flex gap-2">
                  {s.status === 'active' ? (
                    <Button
                      kind="secondary"
                      onClick={() => change(s.id, 'paused')}
                    >
                      {t('Pause')}
                    </Button>
                  ) : (
                    <Button
                      kind="secondary"
                      onClick={() => change(s.id, 'active')}
                    >
                      {t('Resume')}
                    </Button>
                  )}
                  <Button
                    kind="secondary"
                    onClick={() => change(s.id, 'cancelled')}
                  >
                    {t('Cancel')}
                  </Button>
                </div>
              </div>
            ))
        )}
      </Card>
      <Card className="p-5">
        <h2 className="mb-3 text-xl font-semibold text-ink">
          {t('Your orders')}
        </h2>
        {!orders ? <Spinner /> : null}
        {orders && !orders.length ? (
          <p className="text-sm text-fg-muted">{t('No orders yet.')}</p>
        ) : null}
        <ul className="divide-y divide-border-token">
          {orders?.map((o) => (
            <li key={o.id}>
              <Link
                to={`/account/orders/${o.id}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 text-sm hover:text-brand"
              >
                <span>
                  <span className="font-semibold">{o.reference}</span>{' '}
                  <span className="text-fg-muted">
                    {formatDate(o.createdAt)}
                  </span>
                </span>
                <span className="text-right font-semibold">
                  {money(o.quote.total)}
                </span>
                <span className="truncate text-fg-muted">
                  {o.quote.lines.map((l) => l.title).join(', ')}
                </span>
                <span className="justify-self-end">
                  <Badge tone={STATUS_TONE[shownStatus(o)]}>
                    {t(statusLabel[shownStatus(o)])}
                  </Badge>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

export function AccountOrder() {
  const { id } = useParams();
  const [order, setOrder] = useState<OrderView | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    void api<OrderView>(`/api/account/orders/${id}`).then(setOrder, (e) =>
      setError(e.message),
    );
  }, [id]);
  if (error)
    return (
      <div className="mx-auto max-w-3xl px-5 py-16">
        <Notice tone="error">{error}</Notice>
      </div>
    );
  if (!order) return <Spinner />;
  return (
    <OrderView_
      key={order.id}
      order={order}
      pay={() => api(`/api/account/orders/${id}/pay`, {})}
    />
  );
}
