import { NOUNS, t, tn } from '../i18n.ts';
// /recover#<key>: the link in a cart reminder email. Puts the saved cart back.

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.ts';
import { Button, Card, Notice, Spinner } from '../components/ui.tsx';
import type { CartLine } from '../domain/types.ts';
import { useStore } from '../store.tsx';

interface Preview {
  state: string;
  lines: CartLine[];
  code?: string;
  expiresAt: string;
}

export function Recover() {
  const token = window.location.hash.slice(1);
  // The "Stop these reminders" link in the email: ?stop=1. Stopping takes one
  // click here (a mail scanner opening the link stops nothing).
  const stopFirst = new URLSearchParams(window.location.search).has('stop');
  const { setCart, reloadCatalog } = useStore();
  const navigate = useNavigate();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState('');
  const [stopped, setStopped] = useState(false);
  useEffect(() => {
    void api<Preview>('/api/recover/preview', { token }).then(setPreview, (e) =>
      setError(e.message),
    );
  }, [token]);
  if (error)
    return (
      <div className="mx-auto max-w-3xl px-5 py-16">
        <Notice tone="error">{error}</Notice>
      </div>
    );
  if (!preview) return <Spinner />;
  if (preview.state !== 'active')
    return (
      <Card className="mx-auto my-16 max-w-lg p-6 text-center">
        <p>
          {t('This saved cart is no longer open (')}
          {preview.state}).
        </p>
        <Link to="/" className="mt-4 inline-block text-brand underline">
          {t('Back to the shop')}
        </Link>
      </Card>
    );
  const stopButton = stopped ? (
    <Notice tone="success">{t('No more reminders for this cart.')}</Notice>
  ) : (
    <Button
      kind={stopFirst ? 'primary' : 'secondary'}
      className="w-full py-3"
      onClick={async () => (
        await api('/api/recover/stop', { token }),
        setStopped(true)
      )}
    >
      {t('Stop the reminders')}
    </Button>
  );
  return (
    <Card className="mx-auto my-16 max-w-lg space-y-4 p-6">
      {stopFirst ? (
        <>
          <h1 className="text-[28px] font-semibold text-ink">
            {t('Stop these reminders?')}
          </h1>
          <p className="text-fg-muted">
            {t(
              'You opened the link to stop the cart reminders. One click and no more emails come about this cart.',
            )}
          </p>
          {stopButton}
        </>
      ) : null}
      <h1 className="text-[28px] font-semibold text-ink">
        {t('Welcome back')}
      </h1>
      <p className="text-fg-muted">
        {t('Your cart is ready:')} {tn(preview.lines.length, ...NOUNS.item)}.
        {preview.code ? (
          <>
            {' '}
            {t('Your code')} <strong>{preview.code}</strong>{' '}
            {t('is added: 10% off.')}
          </>
        ) : null}
      </p>
      <Button
        kind={stopFirst ? 'secondary' : 'primary'}
        className="w-full py-3"
        onClick={async () => {
          await api('/api/recover/restore', { token });
          setCart({
            lines: preview.lines,
            coupon: preview.code ?? '',
            giftDeclined: false,
          });
          await reloadCatalog();
          navigate('/checkout');
        }}
      >
        {t('Back to my cart')}
      </Button>
      {stopFirst ? null : stopButton}
    </Card>
  );
}
