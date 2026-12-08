// Screenshots of the shop at desktop and phone width (`npm run screenshots`).
// Needs the shop running (`npm run dev`) and Google Chrome (or Playwright's
// own Chromium). Places ONE guest test order (example.com) and pays it with
// the simulated payment, for the receipt shots.
//
//   node scripts/screenshots.mjs [--base http://localhost:3215]
//   node scripts/screenshots.mjs --only 01,06   just these pages; no order is
//                                               placed (so not 07, 08, 11, 12)

import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { translate } from '../src/i18n.ts';

const argv = process.argv.slice(2);
const BASE = argv.includes('--base')
  ? argv[argv.indexOf('--base') + 1]
  : 'http://localhost:3215';
const ONLY = argv.includes('--only')
  ? argv[argv.indexOf('--only') + 1].split(',')
  : null;
const OUT = path.resolve(import.meta.dirname, '../screenshots');
mkdirSync(OUT, { recursive: true });

const browser = await chromium
  .launch({ channel: 'chrome' })
  .catch(() => chromium.launch());
const SIZES = {
  desktop: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
};
const CART = {
  lines: [
    { bundle: 'robot-starter-bundle', quantity: 1 },
    { sku: 'EL-BME280', quantity: 1 },
    { sku: 'EL-PIR-1', quantity: 1 },
    { sku: 'EL-SG90-5', quantity: 1 },
  ],
  coupon: '',
  giftDeclined: false,
};

// Test logins, read without printing them.
const LOGINS = path.resolve(import.meta.dirname, '../demo-logins.local');
const login = existsSync(LOGINS)
  ? Object.fromEntries(
      readFileSync(LOGINS, 'utf8')
        .split('\n')
        .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
        .map((l) => [
          l.slice(0, l.indexOf('=')).trim(),
          l.slice(l.indexOf('=') + 1).trim(),
        ]),
    )
  : {};

async function shoot(
  name,
  size,
  url,
  { full = false, before, lang = 'en', state } = {},
) {
  if (ONLY && !ONLY.some((n) => name.startsWith(n))) return;
  const context = await browser.newContext({
    viewport: SIZES[size],
    deviceScaleFactor: size === 'phone' ? 2 : 1,
    storageState: state,
  });
  const page = await context.newPage();
  await page.addInitScript(
    ({ cart, lang, shopping, compare }) => {
      localStorage.setItem('electron-lang', lang);
      if (!shopping) return; // account and warehouse: no cart, no compare bar
      localStorage.setItem('electron-cart-v1', JSON.stringify(cart));
      // A full page has no compare bar: it would lie across the middle.
      if (!compare) return;
      localStorage.setItem(
        'electron-compare-v1',
        JSON.stringify([
          'raspberry-pi-pico-2-w',
          'espressif-esp32-s3-devkitc-1',
          'arduino-nano-esp32',
        ]),
      );
    },
    { cart: CART, lang, shopping: !state, compare: !full },
  );
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  // Scroll through once so lazy pictures load, then back to the top.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
  });
  // The pictures can take a few seconds each.
  await page
    .waitForFunction(
      () => [...document.images].every((i) => i.complete && i.naturalWidth > 0),
      undefined,
      { timeout: 30_000 },
    )
    .catch(() =>
      console.log(`  (${name}: some pictures did not load in 30 s)`),
    );
  await page.waitForTimeout(600);
  if (before) await before(page);
  // A full page is shot from the top, so the sticky header sits where it belongs.
  if (full) await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await page.screenshot({
    path: path.join(OUT, `${name}-${size}.png`),
    fullPage: full,
  });
  await context.close();
  console.log(`  ${name}-${size}.png`);
}

/** A signed-in browser state for a test login (cookies only). */
async function signedIn(who) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(BASE);
  const ok = await page.evaluate(
    async (body) =>
      (
        await fetch('/api/auth/sign-in', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      ).ok,
    { email: login[`${who}_EMAIL`], password: login[`${who}_PASSWORD`] },
  );
  if (!ok) throw new Error(`Sign-in failed for the ${who} test login`);
  const state = await context.storageState();
  await context.close();
  return { state, page: null };
}

async function payOrder(token, state) {
  const context = await browser.newContext({ storageState: state });
  const pay = await context.newPage();
  await pay.addInitScript(() => localStorage.setItem('electron-lang', 'en'));
  await pay.goto(`${BASE}/orders/${token}`, { waitUntil: 'networkidle' });
  await pay
    .getByRole('button', {
      name: new RegExp(
        `^${translate('en', 'Pay {amount}', { amount: '' }).trim()} `,
      ),
    })
    .click();
  await pay
    .getByText(
      translate(
        'en',
        'Thank you! The order is paid; a confirmation email is on its way. We pack it within one working day.',
      ),
    )
    .waitFor({ timeout: 30000 });
  await context.close();
}

const L = (text) => translate('en', text);

// One guest order for the receipt shots, to an Omniva locker in Vilnius.
const directory = JSON.parse(
  readFileSync(
    path.resolve(import.meta.dirname, '../src/data/parcel-lockers.json'),
    'utf8',
  ),
);
const locker = directory.lockers.find(
  (l) => l.carrier === 'omniva' && l.city === 'Vilnius',
);
async function placeOrder(customer, state) {
  const context = await browser.newContext({ storageState: state });
  const page = await context.newPage();
  await page.goto(BASE);
  const order = await page.evaluate(
    async ({ cart, lockerId, customer }) => {
      const r = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: crypto.randomUUID(),
          lines: cart.lines,
          delivery: 'locker',
          carrier: 'omniva',
          lockerId,
          remindMe: true,
          acceptedTerms: true,
          customer,
        }),
      });
      return r.json();
    },
    { cart: CART, lockerId: locker.id, customer },
  );
  await context.close();
  if (!order.token) throw new Error(`Order failed: ${JSON.stringify(order)}`);
  return order;
}
const order = ONLY
  ? { token: '' }
  : await placeOrder({
      firstName: 'Sophie',
      lastName: 'Walker',
      email: 'sophie.walker@example.com',
      phone: '+44 7700 900123',
    });

for (const size of ['desktop', 'phone']) {
  await shoot('01-home', size, '/', { full: size === 'desktop' });
  await shoot('02-aisle-sensors', size, '/c/sensors', {
    full: size === 'desktop',
  });
  await shoot('03-product-raspberry-pi-5', size, '/p/raspberry-pi-5', {
    full: size === 'desktop',
  });
  await shoot('04-bundle-robot-starter', size, '/b/robot-starter-bundle', {
    full: size === 'desktop',
  });
  await shoot('05-cart', size, '/cart');
  await shoot('06-checkout', size, '/checkout', {
    full: size === 'desktop',
    before: async (p) => {
      await p.getByRole('textbox', { name: L('First name') }).fill('Sophie');
      await p.getByRole('textbox', { name: L('Last name') }).fill('Walker');
      await p
        .getByRole('textbox', { name: L('Email') })
        .fill('sophie.walker@example.com');
      await p
        .getByRole('textbox', { name: L('Phone') })
        .fill('+44 7700 900123');
      await p
        .getByRole('listbox', { name: L('Parcel lockers') })
        .getByRole('option')
        .nth(2)
        .click();
      await p.waitForTimeout(200);
    },
  });
  if (!ONLY)
    await shoot('07-order-awaiting-payment', size, `/orders/${order.token}`);
  await shoot('09-monthly-box', size, '/monthly-box');
  await shoot('13-projects', size, '/blog');
  await shoot('14-post-sauna-monitor', size, '/blog/sauna-temperature-monitor');
  await shoot('15-makers', size, '/makers');
  await shoot('16-build-harbour-tug', size, '/builds/harbour-tug-rc-boat', {
    full: size === 'desktop',
  });
  await shoot('10-compare', size, '/compare', {
    before: async (p) => {
      await p.evaluate(() => window.scrollTo(0, 0));
    },
  });
}

// Pay it (simulated), then the paid receipt.
if (!ONLY) await payOrder(order.token);
for (const size of ['desktop', 'phone'])
  if (!ONLY) await shoot('08-order-paid', size, `/orders/${order.token}`);

// The same shop in Lithuanian.
for (const size of ['desktop', 'phone']) {
  await shoot('01-home-lt', size, '/', { lang: 'lt' });
  await shoot('03-product-raspberry-pi-5-lt', size, '/p/raspberry-pi-5', {
    lang: 'lt',
  });
  await shoot('16-build-harbour-tug-lt', size, '/builds/harbour-tug-rc-boat', {
    lang: 'lt',
  });
}

// Signed in: one paid order for the test customer, their account page, and
// the Warehouse page for the staff login.
if (ONLY) {
  // no orders, no signed-in pages
} else if (login.CUSTOMER_EMAIL && login.WAREHOUSE_EMAIL) {
  const customer = await signedIn('CUSTOMER');
  const mine = await placeOrder(
    {
      firstName: login.CUSTOMER_FIRST_NAME,
      lastName: login.CUSTOMER_LAST_NAME,
      email: login.CUSTOMER_EMAIL,
      phone: '+1 202 555 0143',
    },
    customer.state,
  );
  await payOrder(mine.token, customer.state);
  const staff = await signedIn('WAREHOUSE');
  for (const size of ['desktop', 'phone']) {
    await shoot('11-account', size, '/account', { state: customer.state });
    await shoot('12-warehouse', size, '/staff', {
      state: staff.state,
      full: size === 'desktop',
    });
  }
} else console.log('No test logins in demo-logins.local: skipped 11 and 12.');

await browser.close();
console.log(`Screenshots in ${OUT}`);
