// Screenshots of the shop at desktop and phone width (`npm run screenshots`).
// Needs the shop running (`npm run dev`) and Google Chrome (or Playwright's
// own Chromium). Places ONE guest test order (example.com) and pays it with
// the simulated payment, for the receipt shots.
//
//   node scripts/screenshots.mjs [--base http://localhost:3215]

import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const argv = process.argv.slice(2);
const BASE = argv.includes('--base')
  ? argv[argv.indexOf('--base') + 1]
  : 'http://localhost:3215';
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

async function shoot(name, size, url, { full = false, before } = {}) {
  const page = await browser.newPage({
    viewport: SIZES[size],
    deviceScaleFactor: size === 'phone' ? 2 : 1,
  });
  await page.addInitScript((cart) => {
    localStorage.setItem('electron-cart-v1', JSON.stringify(cart));
    localStorage.setItem(
      'electron-compare-v1',
      JSON.stringify([
        'raspberry-pi-pico-2-w',
        'espressif-esp32-s3-devkitc-1',
        'arduino-nano-esp32',
      ]),
    );
  }, CART);
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  // Scroll through once so lazy pictures load, then back to the top.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(600);
  if (before) await before(page);
  await page.screenshot({
    path: path.join(OUT, `${name}-${size}.png`),
    fullPage: full,
  });
  await page.close();
  console.log(`  ${name}-${size}.png`);
}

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
const page = await browser.newPage();
await page.goto(BASE);
const order = await page.evaluate(
  async ({ cart, lockerId }) => {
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
        customer: {
          firstName: 'Sophie',
          lastName: 'Walker',
          email: 'sophie.walker@example.com',
          phone: '+44 7700 900123',
        },
      }),
    });
    return r.json();
  },
  { cart: CART, lockerId: locker.id },
);
await page.close();
if (!order.token) throw new Error(`Order failed: ${JSON.stringify(order)}`);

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
      await p.getByRole('textbox', { name: 'First name' }).fill('Sophie');
      await p.getByRole('textbox', { name: 'Last name' }).fill('Walker');
      await p
        .getByRole('textbox', { name: 'Email' })
        .fill('sophie.walker@example.com');
      await p.getByRole('textbox', { name: 'Phone' }).fill('+44 7700 900123');
      await p
        .getByRole('listbox', { name: 'Parcel lockers' })
        .getByRole('option')
        .nth(2)
        .click();
      await p.waitForTimeout(200);
    },
  });
  await shoot('07-order-awaiting-payment', size, `/orders/${order.token}`);
  await shoot('09-monthly-box', size, '/monthly-box');
  await shoot('10-compare', size, '/compare', {
    before: async (p) => {
      await p.evaluate(() => window.scrollTo(0, 0));
    },
  });
}

// Pay it (simulated), then the paid receipt.
const pay = await browser.newPage();
await pay.goto(`${BASE}/orders/${order.token}`, { waitUntil: 'networkidle' });
await pay.getByRole('button', { name: /^Pay / }).click();
await pay.getByText('Thank you! The order is paid').waitFor({ timeout: 30000 });
await pay.close();
for (const size of ['desktop', 'phone'])
  await shoot('08-order-paid', size, `/orders/${order.token}`);

await browser.close();
console.log(`Screenshots in ${OUT}`);
