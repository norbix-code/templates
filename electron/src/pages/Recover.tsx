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
        <p>This saved cart is no longer open ({preview.state}).</p>
        <Link to="/" className="mt-4 inline-block text-brand underline">
          Back to the shop
        </Link>
      </Card>
    );
  return (
    <Card className="mx-auto my-16 max-w-lg space-y-4 p-6">
      <h1 className="text-[28px] font-semibold text-ink">Welcome back</h1>
      <p className="text-fg-muted">
        Your cart is ready: {preview.lines.length} item
        {preview.lines.length === 1 ? '' : 's'}.
        {preview.code ? (
          <>
            {' '}
            Your code <strong>{preview.code}</strong> is added: 10% off.
          </>
        ) : null}
      </p>
      <Button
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
        Back to my cart
      </Button>
      {stopped ? (
        <Notice tone="success">No more reminders for this cart.</Notice>
      ) : (
        <button
          className="w-full text-sm text-fg-muted underline"
          onClick={async () => (
            await api('/api/recover/stop', { token }),
            setStopped(true)
          )}
        >
          Stop the reminders
        </button>
      )}
    </Card>
  );
}
