// Drives the local app in a headless browser, the way a person would:
// signs in, (optionally) drops files on the client page, waits until every
// file reached an end state, and saves screenshots.
//
//   node scripts/demo-run.mjs marcus                 just sign in and take a screenshot
//   node scripts/demo-run.mjs marcus demo-files/marcus   drop every file of a folder
//   node scripts/demo-run.mjs mia                    Mia's office view
//   node scripts/demo-run.mjs mia --approve          and press the first "Approve"
//   add --phone for a phone-width window
//
// Logins come from demo-logins.local (git-ignored). Each dropped file is one
// AI model call in the project.
import { readdirSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { settings as env } from './lib/settings.mjs';

const BASE = process.env.APP_URL ?? 'http://localhost:3210';

const WHO = {
  mia: [env.MIA_EMAIL, env.MIA_PASSWORD],
  marcus: [env.CLIENT_1_EMAIL, env.CLIENT_PASSWORD],
  tom: [env.CLIENT_2_EMAIL, env.CLIENT_PASSWORD],
  sarah: [env.CLIENT_3_EMAIL, env.CLIENT_PASSWORD],
};

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const [who, folder] = args.filter((a) => !a.startsWith('--'));
if (!WHO[who]) {
  console.error('Who? One of: ' + Object.keys(WHO).join(', '));
  process.exit(2);
}
const phone = flags.has('--phone');
const shots = resolve('screenshots');
mkdirSync(shots, { recursive: true });
const shot = (page, name) =>
  page.screenshot({
    path: join(shots, `${who}${phone ? '-phone' : ''}-${name}.png`),
    fullPage: true,
  });

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 860 },
  deviceScaleFactor: 2,
});
page.on('pageerror', (e) => console.error('page error:', e.message));

await page.goto(BASE + '/sign-in');
await page.fill('input[name="userName"]', WHO[who][0]);
await page.fill('input[name="password"]', WHO[who][1]);
await page.click('button[type="submit"]');
await page.waitForSelector('h1', { timeout: 30000 });
await page.waitForTimeout(2500);
await shot(page, '1-signed-in');
console.warn(
  'signed in as',
  who,
  '-',
  await page.locator('h1').first().innerText(),
);

if (folder) {
  const files = readdirSync(folder)
    .filter((f) => !f.startsWith('.'))
    .map((f) => join(folder, f));
  console.warn('dropping', files.length, 'files');
  await page.setInputFiles('[data-testid="file-input"]', files);
  await page.waitForTimeout(1500);
  await shot(page, '2-just-dropped');
  const started = Date.now();
  let last = '';
  // every file: its own row, and no row still on its way
  for (;;) {
    const rows = await page
      .locator('[data-testid="invoice-row"]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-status')));
    const sending = await page.getByText('Uploading', { exact: true }).count();
    const line = `${rows.length} rows: ${rows.join(', ')}${sending ? ` (+${sending} uploading)` : ''}`;
    if (line !== last) {
      console.warn(`${Math.round((Date.now() - started) / 1000)}s  ${line}`);
      if (rows.includes('processing') && !last.includes('processing'))
        await shot(page, '3-processing');
      last = line;
    }
    const failed = await page.getByText('Not sent', { exact: true }).count();
    const moving = rows.some((s) => s === 'uploaded' || s === 'processing');
    if (!sending && !moving && rows.length + failed >= files.length) break;
    if (Date.now() - started > 240000) {
      console.error('gave up after 4 minutes');
      break;
    }
    await page.waitForTimeout(1000);
  }
  await shot(page, '4-done');
  const refused = await page
    .locator('li', { hasText: 'Not sent' })
    .evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
  for (const r of refused) console.warn('refused:', r);
}

for (const tab of ['Clients', 'Export']) {
  if (!flags.has('--tabs')) break;
  await page.goto(`${BASE}/${tab.toLowerCase()}`);
  await page.waitForTimeout(2500);
  await shot(page, `tab-${tab.toLowerCase()}`);
  console.warn(
    `--- ${tab} ---\n` +
      (await page.locator('main').innerText()).slice(0, 1500),
  );
}

if (flags.has('--company')) {
  await page.goto(BASE + '/company');
  await page.waitForTimeout(3000);
  await shot(page, 'company');
  console.warn(
    'company:',
    (await page.getByTestId('profile-card').innerText()).replace(/\s+/g, ' '),
  );
}

if (flags.has('--profile')) {
  // the client's own company details (Your company card)
  const card = page.getByTestId('profile-card');
  if (await card.getByRole('button', { name: 'Change' }).count())
    await card.getByRole('button', { name: 'Change' }).click();
  await page.fill('input[name="company_name"]', 'Bright Bakery LLC');
  await page.fill('input[name="contact_name"]', 'Sarah Collins');
  await page.fill('input[name="tax_id"]', 'US 47-5512903');
  await page.fill('input[name="phone"]', '+1 217 555 0164');
  await page.fill(
    'input[name="address"]',
    '412 Main Street, Springfield, IL 62701',
  );
  await card.getByRole('button', { name: 'Save' }).click();
  await page.waitForTimeout(2500);
  await shot(page, 'profile');
  console.warn('profile:', (await card.innerText()).replace(/\s+/g, ' '));
}

// --open="file name" opens that invoice's detail; with --message="…" writes it,
// with --replace=path sends a new file for it.
const openArg = args.find((a) => a.startsWith('--open='));
if (openArg) {
  const name = openArg.slice('--open='.length);
  await page.goto(BASE + '/');
  await page.waitForSelector('[data-testid="open-detail"]', { timeout: 30000 });
  const byText = page.getByTestId('open-detail').filter({ hasText: name });
  if (await byText.count()) await byText.first().click();
  else
    await page
      .locator('tr', { hasText: name })
      .getByTestId('open-detail')
      .first()
      .click();
  const panel = page.getByTestId('invoice-detail');
  await panel.waitFor();
  await page.waitForTimeout(800);
  const msgArg = args.find((a) => a.startsWith('--message='));
  if (msgArg) {
    await panel
      .locator('textarea[name="message"]')
      .fill(msgArg.slice('--message='.length));
    await panel.getByRole('button', { name: 'Send message' }).click();
    await page.waitForTimeout(2500);
  }
  const repArg = args.find((a) => a.startsWith('--replace='));
  if (repArg) {
    await panel
      .getByTestId('replace-input')
      .setInputFiles(repArg.slice('--replace='.length));
    await panel.getByText('is on its way').waitFor({ timeout: 60000 });
  }
  await shot(page, 'detail');
  console.warn(
    'detail:',
    (await panel.innerText()).replace(/\s+/g, ' ').slice(0, 900),
  );
}

// --statement=path: send a bank statement and wait until its lines are read;
// --bank: just open the Bank page and print every statement's lines.
const stArg = args.find((a) => a.startsWith('--statement='));
if (stArg || flags.has('--bank')) {
  await page.goto(BASE + '/bank');
  await page.waitForTimeout(2500);
  if (stArg) {
    await page.setInputFiles(
      '[data-testid="statement-input"]',
      stArg.slice('--statement='.length),
    );
    const started = Date.now();
    for (;;) {
      await page.waitForTimeout(3000);
      const text = await page.getByTestId('statement').first().innerText();
      if (!/Uploaded|Processing/.test(text) || Date.now() - started > 240000)
        break;
    }
  }
  for (const card of await page.getByTestId('statement').all()) {
    await card.locator('button').first().click();
    await page.waitForTimeout(800);
    console.warn(
      'statement:',
      (await card.innerText()).replace(/\s+/g, ' ').slice(0, 2500),
    );
  }
  await shot(page, 'bank');
}

const inviteArg = args.find((a) => a.startsWith('--invite='));
if (inviteArg) {
  // --invite="Full Name|Company|email"
  const [fullName, company, email] = inviteArg
    .slice('--invite='.length)
    .split('|');
  await page.goto(`${BASE}/clients`);
  await page.waitForSelector('[data-testid="invite-form"]');
  await page.fill('input[name="invite_name"]', fullName);
  await page.fill('input[name="invite_company"]', company);
  await page.fill('input[name="invite_email"]', email);
  await page.getByRole('button', { name: 'Send invitation' }).click();
  await page.waitForSelector(
    '[data-testid="invite-form"] [class*="bg-success-bg"], [data-testid="invite-form"] [class*="bg-error-bg"]',
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  await shot(page, 'invited');
  console.warn(
    'invite:',
    (await page.getByTestId('invite-form').innerText())
      .replace(/\s+/g, ' ')
      .slice(-220),
  );
  const row = page.getByTestId('client-row').filter({ hasText: email });
  console.warn('row:', (await row.innerText()).replace(/\s+/g, ' '));
}

if (flags.has('--export')) {
  await page.goto(`${BASE}/export`);
  await page.waitForTimeout(1500);
  for (const label of ['Excel (.xlsx)', 'CSV', 'Xero bills (.csv)']) {
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: label, exact: true }).click(),
    ]);
    const to = join(shots, dl.suggestedFilename());
    await dl.saveAs(to);
    console.warn('saved', to);
  }
}

if (flags.has('--approve') || flags.has('--send-back')) {
  await page.goto(BASE + '/');
  await page.waitForTimeout(3000);
}
for (const [flag, label] of [
  ['--approve', 'Approve'],
  ['--send-back', 'Send back'],
]) {
  if (!flags.has(flag)) continue;
  const approve = page.getByRole('button', { name: label }).first();
  if (await approve.count()) {
    await approve.click();
    await page.waitForFunction(
      () =>
        !document.querySelector(
          '[data-testid="needs-decision"] button:disabled',
        ),
      null,
      { timeout: 30000 },
    );
    await page.waitForTimeout(1500);
    await shot(page, `5-${label.toLowerCase().replace(' ', '-')}`);
    console.warn(`${label}: done`);
  } else console.warn('nothing waits for a decision');
}

console.warn(await page.locator('main').innerText());
await browser.close();
