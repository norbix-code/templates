// Opens one page of the local app as a demo user and saves a screenshot.
//
//   node scripts/shot.mjs emma /                 → screenshots/emma-week.png
//   node scripts/shot.mjs lucas /pets/<id> pet   → screenshots/lucas-pet.png
//   add --phone for a phone-width window
//
// Logins come from demo-logins.local (git-ignored, written by norbix/demo.py).
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

export const BASE = process.env.APP_URL ?? 'http://localhost:3212';

export function logins() {
  const env = {};
  for (const line of readFileSync('demo-logins.local', 'utf8').split('\n')) {
    const i = line.indexOf('=');
    if (i > 0 && !line.startsWith('#'))
      env[line.slice(0, i)] = line.slice(i + 1);
  }
  return env;
}

/** A signed-in page for emma, lucas or hannah. */
export async function signIn(who, { phone = false } = {}) {
  const env = logins();
  const key = who.toUpperCase();
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: phone
      ? { width: 390, height: 844 }
      : { width: 1280, height: 860 },
    deviceScaleFactor: 2,
    locale: 'en-US',
    timezoneId: 'UTC',
  });
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('console', (m) => {
    if (m.type() === 'error')
      console.error('console error:', m.text().slice(0, 300));
  });
  await page.goto(BASE + '/sign-in');
  await page.fill('input[name="userName"]', env[`${key}_EMAIL`]);
  await page.fill('input[name="password"]', env[`${key}_PASSWORD`]);
  await page.click('button[type="submit"]');
  await page.waitForSelector('h1', { timeout: 30000 });
  return { browser, page };
}

export async function shot(page, name) {
  const dir = resolve('screenshots');
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `${name}.png`), fullPage: true });
  console.warn('saved screenshots/' + name + '.png');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const phone = args.includes('--phone');
  const [who = 'emma', path = '/', name = 'week'] = args.filter(
    (a) => !a.startsWith('--'),
  );
  const { browser, page } = await signIn(who, { phone });
  await page.goto(BASE + path);
  await page.waitForSelector('h1', { timeout: 30000 });
  await page.waitForTimeout(2500);
  await shot(page, `${who}${phone ? '-phone' : ''}-${name}`);
  await browser.close();
}
