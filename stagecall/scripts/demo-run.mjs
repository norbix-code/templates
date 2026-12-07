// Drives the local app in a headless browser, the way a person would, and
// saves screenshots to screenshots/. One scene per command:
//
//   node scripts/demo-run.mjs signin                       the sign-in page
//   node scripts/demo-run.mjs noor                         Noor's pages: overview, talks, schedule, speakers, tickets, map
//   node scripts/demo-run.mjs daan --propose               Daan sends a proposal with slides
//   node scripts/demo-run.mjs noor --accept "Offline"      Noor accepts the talk whose title contains "Offline"
//   node scripts/demo-run.mjs noor --decline "agency"      … or declines it
//   node scripts/demo-run.mjs noor --place "Offline" --slot "Thu 18 Mar, 15:45"   put an accepted talk in a free slot
//   node scripts/demo-run.mjs noor --move "Payments" --slot "Fri 19 Mar, 11:30–12:15, Pier"   move a placed talk
//   node scripts/demo-run.mjs noor --invite "Lisa van den Berg|lisa.vandenberg@example.com|Kinderdijk Apps"
//   node scripts/demo-run.mjs priya | daan | marcus        a speaker's own page
//   node scripts/demo-run.mjs emily --buy                  Emily reserves a ticket (and pays, when Stripe is set up)
//   node scripts/demo-run.mjs emily --star "Payments" --star "Tiny models"   star talks for her room plan
//   node scripts/demo-run.mjs demo                         the live demo (app with DEMO_MODE=true): both ways in,
//                                                         a review as the manager, one imitated ticket sale
//   add --phone for a phone-width window
//
// Logins come from demo-logins.local (git-ignored). The app must run (npm run dev).
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const BASE = process.env.APP_URL ?? 'http://localhost:3211';
const env = Object.fromEntries(
  readFileSync('demo-logins.local', 'utf8')
    .split('\n')
    .filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => [
      l.slice(0, l.indexOf('=')),
      l.slice(l.indexOf('=') + 1).trim(),
    ]),
);

const args = process.argv.slice(2);
const who = args[0];
const flag = (name) => args.includes(`--${name}`);
const value = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const values = (name) =>
  args.flatMap((a, i) => (a === `--${name}` ? [args[i + 1]] : []));

const phone = flag('phone');
// the scene's own name in the file name, so scenes do not overwrite each other
const scene =
  ['propose', 'accept', 'decline', 'place', 'move', 'buy', 'star'].find((s) =>
    flag(s),
  ) ?? 'pages';
const shots = resolve('screenshots');
mkdirSync(shots, { recursive: true });
let n = 0;
const shot = async (page, name) => {
  n += 1;
  const file = join(
    shots,
    `${who}-${scene}${phone ? '-phone' : ''}-${String(n).padStart(2, '0')}-${name}.png`,
  );
  await page.waitForTimeout(600);
  // the `next dev` issue badge is not part of the app
  await page.evaluate(() =>
    document.querySelectorAll('nextjs-portal').forEach((e) => e.remove()),
  );
  await page.screenshot({ path: file, fullPage: true });
  console.log('  screenshot', file.replace(process.cwd() + '/', ''));
};

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 900 },
  deviceScaleFactor: 2,
});
page.on('pageerror', (e) => console.error('page error:', e.message));
page.on('console', (m) => {
  if (m.type() === 'error')
    console.error('console error:', m.text().slice(0, 300));
});

async function signIn(key) {
  await page.goto(BASE + '/sign-in');
  await page.fill('input[name="userName"]', env[`${key.toUpperCase()}_EMAIL`]);
  await page.fill(
    'input[name="password"]',
    env[`${key.toUpperCase()}_PASSWORD`],
  );
  await page.click('button[type="submit"]');
  await page.waitForSelector('h1', { timeout: 30000 });
  await page.waitForTimeout(2500);
}

async function open(path, heading) {
  await page.goto(BASE + path);
  await page
    .getByRole('heading', { name: heading })
    .first()
    .waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
}

/** Pick an option in a Headless UI listbox (the n-th on the dialog). */
async function pick(scope, index, text) {
  await scope.locator('button[aria-haspopup="listbox"]').nth(index).click();
  await page.getByRole('option', { name: text }).first().click();
}

try {
  if (who === 'signin') {
    await page.goto(BASE + '/sign-in');
    await page.getByRole('button', { name: 'Sign in' }).waitFor();
    await shot(page, 'sign-in');
  } else if (who === 'noor') {
    await signIn('noor');
    if (value('accept') || value('decline')) {
      const title = value('accept') ?? value('decline');
      await open('/talks', 'Talks');
      const card = page
        .locator('div.rounded-token-lg', { hasText: title })
        .filter({ has: page.getByRole('button', { name: 'Review' }) })
        .first();
      await card.getByRole('button', { name: 'Review' }).click();
      const dialog = page.getByRole('dialog');
      await dialog
        .locator('textarea')
        .fill(
          value('note') ??
            (value('accept')
              ? 'Loved the field stories. See you in Rotterdam!'
              : 'Thank you, we had many strong proposals on this topic.'),
        );
      await shot(page, 'review-dialog');
      await dialog
        .getByRole('button', { name: value('accept') ? 'Accept' : 'Decline' })
        .click();
      await dialog.waitFor({ state: 'detached', timeout: 30000 });
      await page.waitForTimeout(2000);
      await shot(page, value('accept') ? 'accepted' : 'declined');
    } else if (value('place') || value('move')) {
      const title = value('place') ?? value('move');
      await open('/schedule', 'Schedule');
      const day = value('slot')?.startsWith('Fri')
        ? 'Fri 19 Mar'
        : 'Thu 18 Mar';
      if (value('move')) {
        // the talk's own day first
        for (const d of ['Thu 18 Mar', 'Fri 19 Mar']) {
          await page.getByRole('button', { name: d }).click();
          if (await page.locator('td button', { hasText: title }).count())
            break;
        }
        await page.locator('td button', { hasText: title }).first().click();
      } else {
        await page.getByRole('button', { name: day }).click();
        await page
          .getByRole('button', { name: new RegExp(title) })
          .first()
          .click();
      }
      const dialog = page.getByRole('dialog');
      await pick(dialog, 0, value('slot'));
      await shot(page, value('move') ? 'move-dialog' : 'place-dialog');
      await dialog
        .getByRole('button', { name: value('move') ? 'Move' : 'Place' })
        .click();
      await dialog.waitFor({ state: 'detached', timeout: 30000 });
      await page.getByRole('button', { name: day }).click();
      await page.waitForTimeout(1500);
      await shot(page, value('move') ? 'moved' : 'placed');
    } else if (value('invite')) {
      // --invite "Name|email|company"
      const [name, email, company] = value('invite').split('|');
      await open('/speakers', 'Speakers');
      await page.getByRole('button', { name: 'Invite a speaker' }).click();
      const dialog = page.getByRole('dialog');
      const boxes = dialog.locator('input');
      await boxes.nth(0).fill(name);
      await boxes.nth(1).fill(email);
      await boxes.nth(2).fill(company ?? '');
      await shot(page, 'invite-dialog');
      await dialog.getByRole('button', { name: 'Send invitation' }).click();
      await page.waitForTimeout(4000);
      await shot(page, 'invited');
    } else {
      await page.waitForSelector('text=Proposals to review');
      await shot(page, 'overview');
      await open('/talks', 'Talks');
      await shot(page, 'talks');
      await open('/schedule', 'Schedule');
      await shot(page, 'schedule-thu');
      await page.getByRole('button', { name: 'Fri 19 Mar' }).click();
      await shot(page, 'schedule-fri');
      await open('/speakers', 'Speakers');
      await shot(page, 'speakers');
      await open('/tickets', 'Tickets');
      await shot(page, 'tickets');
      await open('/map', 'Venue map');
      await shot(page, 'map');
      await page
        .getByRole('button', { name: /Harbour Hall/ })
        .first()
        .click();
      await shot(page, 'map-harbour-hall');
    }
  } else if (['daan', 'priya', 'marcus'].includes(who)) {
    await signIn(who);
    if (flag('propose')) {
      await page.fill(
        'input[name="title"]',
        'Offline-first apps for field workers',
      );
      await page.fill(
        'textarea[name="abstract"]',
        'Dykes, tunnels and basements: our inspectors work where the network does not. How we built a sync engine, resolved conflicts and kept the app fast with no signal at all.',
      );
      await pick(page, 0, 'Mobile');
      await page.fill('input[name="company"]', 'Polder Labs');
      await page.fill('input[name="country"]', 'Netherlands');
      await page.fill(
        'textarea[name="bio"]',
        'Builds offline-first mobile apps for field workers.',
      );
      await page.setInputFiles(
        'input[name="slides"]',
        'demo-files/offline-first-field-apps.pdf',
      );
      await shot(page, 'proposal-form');
      await page.getByRole('button', { name: 'Send the proposal' }).click();
      await page.getByText('In review').first().waitFor({ timeout: 45000 });
      await page.waitForTimeout(1500);
      await shot(page, 'proposal-sent');
    } else {
      await shot(page, 'your-talks');
      await open('/schedule', 'Schedule');
      await shot(page, 'schedule');
    }
  } else if (who === 'emily') {
    await signIn('emily');
    if (flag('buy')) {
      await shot(page, 'ticket-form');
      await page.fill('input[name="company"]', 'Tidewater Labs');
      await page
        .getByRole('button', { name: /Buy and pay by card|Reserve a ticket/ })
        .click();
      await page.waitForTimeout(4000);
      await shot(page, 'after-buy');
    } else if (values('star').length) {
      await open('/schedule', 'Schedule');
      for (const title of values('star')) {
        for (const d of ['Thu 18 Mar', 'Fri 19 Mar']) {
          await page.getByRole('button', { name: d }).click();
          const cell = page.locator('td div', { hasText: title }).filter({
            has: page.getByRole('button', { name: 'Add to my plan' }),
          });
          if (await cell.count()) {
            await cell
              .first()
              .getByRole('button', { name: 'Add to my plan' })
              .click();
            await page.waitForTimeout(1200);
            break;
          }
        }
      }
      await page.getByRole('button', { name: 'Thu 18 Mar' }).click();
      await shot(page, 'schedule-starred');
      await open('/', /^Hi /);
      await shot(page, 'room-plan');
    } else {
      await shot(page, 'home');
    }
  } else if (who === 'demo') {
    // The live demo (the app runs with DEMO_MODE=true): both ways in, a
    // review as the manager, and one imitated ticket sale.
    await page.goto(BASE + '/sign-in');
    await page.getByTestId('demo-ways-in').waitFor({ timeout: 30000 });
    await shot(page, 'sign-in');
    await page.getByRole('button', { name: 'Look around' }).click();
    await page.getByTestId('demo-strip').waitFor({ timeout: 30000 });
    await page.waitForTimeout(1500);
    await shot(page, 'viewer-overview');
    await open('/talks', 'Talks');
    console.log(
      `  viewer sees Review buttons: ${await page.getByRole('button', { name: 'Review', exact: true }).count()}`,
    );
    await shot(page, 'viewer-talks');
    await page.getByRole('button', { name: 'Sign out' }).last().click();
    await page.getByRole('button', { name: 'Try as manager' }).waitFor();
    await page.getByRole('button', { name: 'Try as manager' }).click();
    await page.getByTestId('demo-strip').waitFor({ timeout: 30000 });
    await page.waitForTimeout(1500);
    await open('/talks', 'Talks');
    await page
      .getByRole('button', { name: 'Review', exact: true })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('textarea').fill('Welcome aboard! (demo manager)');
    await dialog.getByRole('button', { name: 'Accept' }).click();
    await dialog.waitFor({ state: 'detached', timeout: 30000 });
    await page.waitForTimeout(1500);
    await shot(page, 'manager-accepted');
    await open('/tickets', 'Tickets');
    await page.fill('input[name="sell-name"]', 'Ada Okonkwo');
    await page.fill('input[name="sell-email"]', 'ada.okonkwo@example.com');
    await page.fill('input[name="sell-company"]', 'Harbourline Apps');
    await shot(page, 'manager-sell-form');
    await page.getByRole('button', { name: 'Buy ticket' }).click();
    await page.getByText('Paid. The volunteers').waitFor({ timeout: 30000 });
    await page.waitForTimeout(6000);
    await shot(page, 'manager-ticket-paid');
  } else {
    console.error('Who? signin, noor, daan, priya, marcus, emily or demo');
    process.exitCode = 2;
  }
} catch (e) {
  await page
    .screenshot({ path: join(shots, `${who}-error.png`), fullPage: true })
    .catch(() => {});
  console.error('failed:', e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
