// Walks the live demo's two ways in, in a real browser, against a running app
// in demo mode, and saves the screenshots to screenshots/demo-*.png.
//
//   APP_URL=http://localhost:3313 node scripts/demo-walk.mjs [--search]
//
// The app must run with DEMO_MODE=true and the demo logins in its environment
// (e.g. docker run --env-file demo-deploy.env.local -e DEMO_MODE=true …).
// --search also runs one real AI parts search as the demo manager (one web
// search, one model call; it counts against the daily cap).
import fs from 'node:fs';
import { chromium } from '@playwright/test';

const BASE = process.env.APP_URL || 'http://localhost:3213';
const OUT = 'screenshots';
const search = process.argv.includes('--search');

async function shot(page, name) {
  await page.mouse.move(0, 0);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.warn(`${OUT}/${name}.png`);
}

function expect(what, ok) {
  console.warn(`${ok ? 'PASS' : 'FAIL'}  ${what}`);
  if (!ok) process.exitCode = 1;
}

async function signOut(page) {
  await page.getByRole('button', { name: 'Sign out' }).first().click();
  await page.waitForURL(/sign-in/);
}

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await (
  await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  })
).newPage();

// The sign-in page: banner and ways in, social buttons switched off
await page.goto(`${BASE}/sign-in`);
await page.getByTestId('demo-ways-in').waitFor();
expect(
  'the sign-in page shows the demo banner',
  await page.getByText('Live demo. Shared data goes back').isVisible(),
);
expect(
  '"Create your own account" is not open',
  await page.getByText('Create your own account: not open yet.').isVisible(),
);
await shot(page, 'demo-1-sign-in');

// Look around: the board, view only
await page.getByRole('button', { name: 'Look around' }).click();
await page.getByTestId('board').waitFor();
await page.waitForTimeout(1500);
expect(
  'the viewer sees the demo strip',
  await page.getByTestId('demo-strip').isVisible(),
);
await shot(page, 'demo-2-look-around');
await page.getByRole('button', { name: /Free the seized 289 V8/ }).click();
await page.getByTestId('card-panel').waitFor();
await page.getByTestId('card-panel').locator('img').first().waitFor();
expect(
  'the viewer gets no "Who does it" picker',
  (await page
    .getByTestId('card-panel')
    .locator('button[aria-haspopup="listbox"]')
    .count()) === 0,
);
expect(
  'the viewer sees the drawn picture',
  await page
    .getByTestId('card-panel')
    .locator('img')
    .first()
    .evaluate(
      (img) =>
        new Promise((done) => {
          const ok = () => done(img.naturalWidth > 0);
          if (img.complete) ok();
          else img.addEventListener('load', ok, { once: true });
          setTimeout(() => done(false), 15_000);
        }),
    )
    .catch(() => false),
);
expect(
  'the viewer cannot add a photo',
  (await page.getByRole('button', { name: /Add a photo/ }).count()) === 0,
);
await shot(page, 'demo-3-viewer-card');
await page.keyboard.press('Escape');
await signOut(page);

// Try as manager: move a card, give one to the AI, (optionally) search
await page.getByRole('button', { name: 'Try as manager' }).click();
await page.getByTestId('board').waitFor();
await page.waitForTimeout(1500);
const grille = page.getByRole('button', { name: /Find a front grille/ });
await grille.scrollIntoViewIfNeeded();
await grille.click();
await page.getByTestId('card-panel').waitFor();
expect(
  'the manager can start a search',
  await page
    .getByRole('button', { name: /Find offers|Search again/ })
    .isVisible(),
);
expect(
  'the manager is told about the daily cap',
  await page.getByText(/AI searches a day for\s+all visitors/).isVisible(),
);
await shot(page, 'demo-4-manager-ai-card');
if (search) {
  await page.getByRole('button', { name: /Find offers|Search again/ }).click();
  await page.getByText('AI is searching').first().waitFor();
  await page
    .getByTestId('offer')
    .first()
    .waitFor({ timeout: 240_000 })
    .catch(() => {});
  await page.waitForTimeout(1000);
  expect(
    'the search put offers on the card',
    (await page.getByTestId('offer').count()) > 0,
  );
  await shot(page, 'demo-5-manager-offers');
}
await page.keyboard.press('Escape');
await signOut(page);
await browser.close();
