// Takes the screenshots the video needs from the running app (npm run dev),
// signed in as the test logins (demo-logins.local), into screenshots/.
//
//   node scripts/screens.mjs              every screen
//   node scripts/screens.mjs offers       only the AI card with its offers
//   node scripts/screens.mjs choose       Ray chooses the first offer (no purchase)
//   node scripts/screens.mjs search       press Find offers on the grille card (one web
//                                         search, one model call), wait, shoot the offers
//   node scripts/screens.mjs halfway      only the board (after npm run reset -- --halfway)
import fs from 'node:fs';
import { chromium, devices } from '@playwright/test';

const BASE = process.env.APP_URL || 'http://localhost:3213';
const OUT = 'screenshots';
const only = process.argv[2];

const logins = fs
  .readFileSync('demo-logins.local', 'utf8')
  .split('\n')
  .filter((l) => l.includes('|'))
  .map((l) => l.split('|').map((s) => s.trim()));
const login = (first) => logins.find((l) => l[0].startsWith(first));

async function signIn(page, first) {
  const [, , email, password] = login(first);
  await page.goto(`${BASE}/sign-in`);
  await page.getByLabel('Email or Username').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.keyboard.press('Enter');
  await page.waitForURL(`${BASE}/`);
}

async function shot(page, name) {
  await page.mouse.move(0, 0);
  // the Next.js dev badge is not part of the app
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.warn(`${OUT}/${name}.png`);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();

  // Ray, on a laptop
  const desk = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  const ray = await desk.newPage();
  if (!only) {
    await ray.goto(`${BASE}/sign-in`);
    await ray.getByLabel('Email or Username').waitFor();
    await shot(ray, '01-sign-in');
  }
  await signIn(ray, 'Ray');
  await ray.getByTestId('board').waitFor();
  await ray.waitForTimeout(1500);
  if (!only) await shot(ray, '02-board');
  if (only === 'halfway') {
    await shot(ray, '08-board-halfway');
    await browser.close();
    return;
  }

  const grille = ray.getByRole('button', { name: /Find a front grille/ });
  await grille.scrollIntoViewIfNeeded();
  await grille.click();
  await ray.getByTestId('card-panel').waitFor();
  await ray.waitForTimeout(800);
  if (only === 'search') {
    await ray.getByRole('button', { name: /Find offers|Search again/ }).click();
    await ray.getByText('AI is searching').first().waitFor();
    await shot(ray, '05a-ai-card-searching');
    await ray.getByTestId('offer').first().waitFor({ timeout: 240_000 });
    await ray.waitForTimeout(1000);
  }
  if (only === 'choose') {
    await ray.getByRole('button', { name: 'Choose this one' }).first().click();
    await ray.getByText("✓ Ray's choice").waitFor();
    await ray.waitForTimeout(500);
    await shot(ray, '05b-ray-chooses');
    await browser.close();
    return;
  }
  await shot(
    ray,
    only === 'offers' || only === 'search' ? '05-ai-card-offers' : '03-ai-card',
  );
  await ray.keyboard.press('Escape');

  if (!only) {
    await ray.getByRole('button', { name: /^✦ AI/ }).click();
    await ray.waitForTimeout(500);
    await shot(ray, '04-board-ai-cards');
  }

  // A mechanic, on a phone
  if (!only) {
    const phone = await browser.newContext({ ...devices['iPhone 13'] });
    const daan = await phone.newPage();
    await signIn(daan, 'Daan');
    await daan.getByTestId('my-card').first().waitFor();
    await shot(daan, '06-mechanic-phone');
    await daan.getByTestId('my-card').first().locator('button').first().click();
    await daan.waitForTimeout(1500);
    await shot(daan, '07-mechanic-card-open');
  }

  await browser.close();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
