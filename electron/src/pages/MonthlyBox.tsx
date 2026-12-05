import { t } from '../i18n.ts';
// The Monthly learning kit box: what is in it, and subscribing (signed in).

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.ts';
import { LockerPicker } from '../components/LockerPicker.tsx';
import {
  Button,
  Card,
  Field,
  inputClass,
  Notice,
  Spinner,
} from '../components/ui.tsx';
import { money } from '../domain/format.ts';
import { useStore } from '../store.tsx';

export function MonthlyBoxPage() {
  const { catalog, me } = useStore();
  const navigate = useNavigate();
  const [carrier, setCarrier] = useState<'dpd' | 'omniva'>('omniva');
  const [lockerId, setLockerId] = useState('');
  const [phone, setPhone] = useState('');
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!catalog) return <Spinner />;
  const box = catalog.monthlyBox;
  if (!box)
    return (
      <p className="py-20 text-center text-fg-muted">
        {t('The monthly box is not on sale right now.')}
      </p>
    );

  async function subscribe(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/account/subscriptions', {
        delivery: 'locker',
        carrier,
        lockerId,
        acceptedTerms: terms,
        customer: { phone },
      });
      navigate('/account');
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-7xl gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[1fr_420px]">
      <div>
        <h1 className="text-[34px] font-semibold text-ink">{box.title}</h1>
        <p className="mt-2 max-w-2xl text-lg text-fg-muted">{box.summary}</p>
        <p className="mt-4 text-sm text-fg-muted">
          {t(
            'Every month we make your box order and email you; you pay it with one click in your account and we ship it to your parcel locker. Pause or cancel whenever you like.',
          )}
        </p>
        <ol className="mt-6 space-y-3">
          {box.themes.map((t) => (
            <li
              key={t.month}
              className="flex gap-4 rounded-token-lg border border-border-token bg-surface p-4"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-orange-100 font-bold text-accent">
                {t.month}
              </span>
              <div>
                <p className="font-semibold">{t.title}</p>
                <p className="text-sm text-fg-muted">{t.summary}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <Card className="h-fit space-y-4 p-6 lg:sticky lg:top-28">
        <div className="-mx-2 -mt-2 overflow-hidden rounded-token-lg bg-tint">
          <img
            src={catalog.bundles.find((b) => b.slug.includes('pico'))?.image}
            alt=""
            className="aspect-[4/3] w-full object-contain p-4"
          />
        </div>
        <p className="text-3xl font-black">
          {money(box.price)}
          <span className="text-base font-medium text-fg-muted">
            {' '}
            {t('a month')}
          </span>
        </p>
        <p className="text-sm text-fg-muted">
          {t('Delivery to a parcel locker is included.')}
        </p>
        {!me.signedIn ? (
          <Link
            to="/account?next=/monthly-box"
            className="block rounded-token bg-brand py-3 text-center font-semibold text-white"
          >
            {t('Sign in to subscribe')}
          </Link>
        ) : (
          <form onSubmit={subscribe} className="space-y-4">
            <div className="flex gap-2 text-sm">
              {(['omniva', 'dpd'] as const).map((c) => (
                <label
                  key={c}
                  className={`flex-1 cursor-pointer rounded-token px-3 py-2 text-center ring-1 ring-inset ${carrier === c ? 'bg-blue-50 ring-brand' : 'ring-border-token'}`}
                >
                  <input
                    type="radio"
                    className="sr-only"
                    checked={carrier === c}
                    onChange={() => (setCarrier(c), setLockerId(''))}
                  />
                  {c === 'dpd' ? 'DPD' : 'Omniva'} {t('locker')}
                </label>
              ))}
            </div>
            <LockerPicker
              carrier={carrier}
              value={lockerId}
              onChange={setLockerId}
            />
            <Field label={t('Phone')}>
              <input
                required
                className={inputClass}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </Field>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                required
                checked={terms}
                onChange={(e) => setTerms(e.target.checked)}
                className="mt-0.5"
              />{' '}
              {t('I accept the terms. I can pause or cancel any month.')}
            </label>
            {error ? <Notice tone="error">{error}</Notice> : null}
            <Button
              type="submit"
              kind="accent"
              className="w-full py-3"
              disabled={busy || !lockerId}
            >
              {busy ? t('One moment…') : t('Start my monthly box')}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
