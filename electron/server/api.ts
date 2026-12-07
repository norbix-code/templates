// The shop's JSON API (/api/…). Each route: who may call it, then one call
// into the module that does the work.

import type { IncomingMessage, ServerResponse } from 'node:http';
import { calculateQuote, InputError } from '../src/domain/pricing.ts';
import type { ShopConfig } from '../src/domain/types.ts';
import {
  currentCustomer,
  demoSignIn,
  saveLanguage,
  register,
  requestPasswordReset,
  requireCustomer,
  sessionCookie,
  signIn,
  signOut,
} from './accounts.ts';
import { getBuild, getBuildFile, getCatalog, getPost } from './catalog.ts';
import { norbixReady, settings } from './config.ts';
import { demoSettings, waysIn, withoutPersonalDetails } from './demo.ts';
import { HttpError, readBody, sendJson } from './http.ts';
import { localize } from './messages.ts';
import {
  customerOrder,
  customerOrders,
  payByToken,
  payOwnOrder,
  placeOrder,
  receipt,
} from './orders.ts';
import {
  checkRecoveryCode,
  previewRecovery,
  restoreRecovery,
  stopRecovery,
} from './recovery.ts';
import { bookShipment, requireStaff, restockSku, warehouse } from './staff.ts';
import {
  changeSubscription,
  mySubscriptions,
  subscribe,
} from './subscriptions.ts';
import { paymentLabel } from './payments.ts';

/** The shopper's language: the X-Shop-Language header, else Lithuanian. */
export const langOf = (req: IncomingMessage) =>
  req.headers['x-shop-language'] === 'en' ? 'en' : 'lt';

/**
 * The visitor's address. Behind the hosting's proxy (TRUST_PROXY=true) that is
 * the last address in X-Forwarded-For, the one the proxy itself saw.
 */
function clientAddress(req: IncomingMessage) {
  const forwarded = String(req.headers['x-forwarded-for'] ?? '')
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean);
  return process.env.TRUST_PROXY === 'true' && forwarded.length
    ? forwarded[forwarded.length - 1]
    : req.socket.remoteAddress;
}

// A few tries per minute per address for sign-in, more for the rest.
const buckets = new Map<string, { count: number; until: number }>();
function rateLimit(req: IncomingMessage, kind: 'auth' | 'write') {
  const key = `${clientAddress(req)}:${kind}`;
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.until < now)
    buckets.set(key, (bucket = { count: 0, until: now + 60_000 }));
  if (++bucket.count > (kind === 'auth' ? 15 : 60))
    throw new HttpError(429, 'Too many tries. Please wait a minute.');
}

type Handler = (
  req: IncomingMessage,
  res: ServerResponse,
  params: string[],
) => Promise<unknown>;
const routes: [string, RegExp, Handler][] = [];
const route = (method: string, path: string, handler: Handler) =>
  routes.push([
    method,
    new RegExp(`^${path.replace(/:\w+/g, '([^/]+)')}$`),
    handler,
  ]);

// For the hosting's checks: answers at once, never calls Norbix.
route('GET', '/api/health', async () => ({ ok: true }));

route('GET', '/api/config', async (): Promise<ShopConfig> => ({
  payments: settings.payments,
  demo: settings.demo,
  waysIn: waysIn(demoSettings(process.env)),
  paymentProvider: paymentLabel(),
  emailMode: 'sandbox',
  norbixReady: norbixReady(),
}));

route('GET', '/api/catalog', (req) => getCatalog(false, langOf(req)));
route('GET', '/api/posts/:slug', async (req, _res, [slug]) => {
  const post = await getPost(slug, langOf(req));
  if (!post) throw new HttpError(404, 'This post does not exist.');
  return post;
});

route('GET', '/api/builds/:slug', async (req, _res, [slug]) => {
  const build = await getBuild(slug, langOf(req));
  if (!build) throw new HttpError(404, 'This build does not exist.');
  return build;
});

const FILE_TYPES: Record<string, string> = {
  print: 'model/stl',
  pins: 'text/markdown; charset=utf-8',
  code: 'text/plain; charset=utf-8',
  licence: 'text/plain; charset=utf-8',
};
route(
  'GET',
  '/api/builds/:slug/files/:name',
  async (req, res, [slug, name]) => {
    rateLimit(req, 'write'); // each download reads the database and the storage
    const found = await getBuildFile(slug, name);
    if (!found) throw new HttpError(404, 'This file does not exist.');
    res.writeHead(200, {
      'Content-Type': FILE_TYPES[found.file.kind],
      'Content-Disposition': `attachment; filename="${found.file.name}"`,
      'Content-Length': String(found.bytes.byteLength),
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=300',
    });
    res.end(Buffer.from(found.bytes));
  },
);

route('POST', '/api/quote', async (req) => {
  const body = await readBody(req);
  const recoveryCodeValid = await checkRecoveryCode(
    body.coupon,
    body.lines as never,
  );
  return calculateQuote(await getCatalog(false, langOf(req)), body.lines, {
    delivery: body.delivery === 'courier' ? 'courier' : 'locker',
    coupon: typeof body.coupon === 'string' ? body.coupon : '',
    giftDeclined: body.giftDeclined === true,
    recoveryCodeValid,
    allowShortStock: true,
  });
});

route('POST', '/api/checkout', async (req) => {
  const signedIn = await currentCustomer(req);
  // A shared demo login orders as a guest: its orders belong to nobody.
  const customer = signedIn?.demoLogin ? undefined : signedIn;
  const body = await readBody(req);
  const order = await placeOrder(
    settings.demo ? withoutPersonalDetails(body) : body,
    customer,
    langOf(req),
  );
  // The live demo imitates the payment: the order goes straight to "paid"
  // through the same workflow, with no bank or card page (docs/demo-checkout.md).
  // If that fails the order stays unpaid and its page shows the Pay button.
  if (settings.demo)
    await payByToken(order.token).catch((e: unknown) =>
      console.error('Demo payment failed:', (e as Error).message),
    );
  return order;
});

route('GET', '/api/orders/:token', async (_req, _res, [token]) =>
  receipt(token),
);
route('POST', '/api/orders/:token/pay', async (_req, _res, [token]) =>
  payByToken(token),
);

route('POST', '/api/recover/preview', async (req) =>
  previewRecovery((await readBody(req)).token),
);
route('POST', '/api/recover/restore', async (req) =>
  restoreRecovery((await readBody(req)).token),
);
route('POST', '/api/recover/stop', async (req) => {
  await stopRecovery((await readBody(req)).token);
  return { ok: true };
});

route('GET', '/api/auth/me', async (req) => {
  const c = await currentCustomer(req);
  if (!c) return { signedIn: false };
  // A shared demo login's email stays on the server: knowing it would let
  // anyone lock the login with wrong passwords.
  return {
    signedIn: true,
    ...c,
    sessionId: undefined,
    ...(c.demoLogin
      ? { email: '', displayName: 'Demo', language: undefined }
      : {}),
  };
});
route('POST', '/api/auth/sign-in', async (req, res) => {
  rateLimit(req, 'auth');
  const session = await signIn(await readBody(req));
  res.setHeader('Set-Cookie', sessionCookie(session));
  return { ok: true };
});
route('POST', '/api/auth/demo', async (req, res) => {
  rateLimit(req, 'auth');
  const session = await demoSignIn((await readBody(req)).who);
  res.setHeader('Set-Cookie', sessionCookie(session));
  return { ok: true };
});
route('POST', '/api/auth/register', async (req, res) => {
  rateLimit(req, 'auth');
  const session = await register(await readBody(req), langOf(req));
  res.setHeader('Set-Cookie', sessionCookie(session));
  return { ok: true };
});
route('POST', '/api/auth/sign-out', async (req, res) => {
  await signOut(req);
  res.setHeader('Set-Cookie', sessionCookie(null));
  return { ok: true };
});
route('POST', '/api/auth/reset', async (req) => {
  rateLimit(req, 'auth');
  await requestPasswordReset(await readBody(req));
  return { ok: true };
});

route('POST', '/api/account/language', async (req) => {
  await saveLanguage(
    await requireCustomer(req),
    (await readBody(req)).language,
  );
  return { ok: true };
});
route('GET', '/api/account/orders', async (req) =>
  customerOrders(await requireCustomer(req)),
);
route('GET', '/api/account/orders/:id', async (req, _res, [id]) =>
  customerOrder(await requireCustomer(req), id),
);
route('POST', '/api/account/orders/:id/pay', async (req, _res, [id]) =>
  payOwnOrder(await requireCustomer(req), id),
);
route('GET', '/api/account/subscriptions', async (req) =>
  mySubscriptions(await requireCustomer(req)),
);
route('POST', '/api/account/subscriptions', async (req) =>
  subscribe(await requireCustomer(req), await readBody(req), langOf(req)),
);
route('POST', '/api/account/subscriptions/:id', async (req, _res, [id]) =>
  changeSubscription(
    await requireCustomer(req),
    id,
    (await readBody(req)).status,
  ),
);

route('GET', '/api/staff/warehouse', async (req) => {
  requireStaff(await currentCustomer(req));
  return warehouse();
});
route('POST', '/api/staff/restock', async (req) => {
  requireStaff(await currentCustomer(req), 'manage');
  return restockSku(await readBody(req));
});
route('POST', '/api/staff/orders/:id/ship', async (req, _res, [id]) => {
  requireStaff(await currentCustomer(req), 'manage');
  return bookShipment(id);
});

/** Answers /api/… requests; returns false for any other path. */
export async function handleApi(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<boolean> {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (!url.pathname.startsWith('/api/')) return false;
  const method = req.method ?? 'GET';
  try {
    if (method === 'POST') {
      // Only our own pages may post (no cross-site forms).
      const origin = req.headers.origin;
      if (
        origin &&
        origin !== settings.appUrl &&
        !origin.startsWith('http://localhost:') &&
        !origin.startsWith('http://127.0.0.1:')
      )
        throw new HttpError(403, 'Requests from other sites are not allowed.');
      if (!url.pathname.startsWith('/api/auth/')) rateLimit(req, 'write');
    }
    for (const [m, pattern, handler] of routes) {
      const match = m === method && url.pathname.match(pattern);
      if (match) {
        const value = await handler(
          req,
          res,
          match.slice(1).map(decodeURIComponent),
        );
        // A handler that sent its own answer (a file) is done.
        if (!res.writableEnded) sendJson(res, 200, value);
        return true;
      }
    }
    throw new HttpError(404, 'Not found.');
  } catch (error) {
    const e = error as Error & { status?: number };
    const known = e instanceof HttpError || e instanceof InputError;
    const status = known
      ? e.status!
      : [401, 403, 429].includes(e.status ?? 0)
        ? e.status!
        : 502;
    if (!known) console.error(`${method} ${url.pathname} failed:`, e.message);
    const message = known
      ? e.message
      : status === 502
        ? 'The shop could not reach its backend. Please try again.'
        : 'Not allowed.';
    sendJson(res, status, { error: localize(message, langOf(req)) });
    return true;
  }
}
