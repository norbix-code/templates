// Runs the video's story once, for real, in a headless browser, and saves a
// screenshot of every Pawbook screen it needs (screenshots/story-*.png).
//
//   npm run reset          a clean demo clinic first (dates move to today)
//   node scripts/story.mjs
//
//   1  Emma's week: today's visits, vaccines due, Bella's birthday
//   2  an owner with two pets (Olivia Bennett: Bella and Milo)
//   3  Bella's whole story: weight, allergies, needs, the last visits
//   4  Lucas (vet) adds his note at the end of the visit and books the next
//      one: the vaccination on the day it is due
//   5  a record added to Bella (a made-up blood test)
//   6  Emma's offer: the new food for sensitive stomachs, sent by text;
//      Norbix sends it only to owners who said yes, the results show it
//   7  an owner who said no (Sanne de Vries)
//
// The reminders (vaccine text, visit text, birthday card) run in Norbix:
// see README, "Test it yourself", for the Scheduler and the messages.
import { BASE, shot, signIn } from './shot.mjs';

const DAY = 86400;
const today = Math.floor(Date.now() / 1000 / DAY) * DAY;
const isoDay = (s) => new Date(s * 1000).toISOString().slice(0, 10);

async function open(page, path) {
  await page.goto(BASE + path);
  await page.waitForSelector('h1', { timeout: 30000 });
  await page.waitForTimeout(2000);
}

async function click(page, selector) {
  await page.locator(selector).first().click();
}

// ── Emma: the week, Olivia, Bella before the visit ───────────────────
let { browser, page } = await signIn('emma');
await page.waitForTimeout(2500);
await shot(page, 'story-1-week');

await click(page, 'aside a:has-text("Owners")');
await page.waitForTimeout(1500);
await shot(page, 'story-2a-owners');
await click(page, 'a:has-text("Olivia Bennett")');
await page.waitForSelector('h1:has-text("Olivia Bennett")');
await page.waitForTimeout(1500);
await shot(page, 'story-2-owner-two-pets');
const ownerUrl = page.url();

await click(page, 'a:has-text("Bella")');
await page.waitForSelector('h1:has-text("Bella")');
await page.waitForTimeout(2000);
const bellaUrl = page.url().replace(BASE, '');
await shot(page, 'story-3-bella-before');
await browser.close();

// ── Lucas: the note and the next visit ───────────────────────────────
({ browser, page } = await signIn('lucas'));
await open(page, bellaUrl);
const due = await page.locator('dt:has-text("Next vaccine") + dd').innerText();
console.warn('Bella, next vaccine:', due);
await page.fill(
  'textarea',
  'Stomach settled since the spring, appetite good. Keep the chicken-free food. Booked her DHPP vaccine for the day it is due.',
);
await page.fill('input[name="weight_kg"]', '11.6');
await click(page, 'button:has-text("Weight check")');
await page.fill('input[type="date"]', isoDay(today + 7 * DAY));
await page.fill('input[type="time"]', '10:00');
await page.fill('input[name="next_reason"]', 'DHPP vaccine');
await page.waitForTimeout(500);
await shot(page, 'story-4a-vet-note');
await click(page, 'button:has-text("Save the note and book")');
await page.waitForSelector('text=Visit today', {
  state: 'detached',
  timeout: 30000,
});
await page.waitForTimeout(2500);
await shot(page, 'story-4b-after-visit');

// ── a record ─────────────────────────────────────────────────────────
await page.setInputFiles(
  'input[type="file"]',
  'demo-files/Bella blood test.pdf',
);
await page.waitForSelector('button:has-text("Bella-blood-test.pdf")', {
  timeout: 30000,
});
await page.waitForTimeout(1000);
await page.locator('h2:has-text("Records")').scrollIntoViewIfNeeded();
await shot(page, 'story-5-records');
await browser.close();

// ── Emma: the offer ──────────────────────────────────────────────────
({ browser, page } = await signIn('emma'));
await open(page, '/offers');
await click(page, 'button:has-text("Gentle Tummy dry food")');
await page.waitForTimeout(1500);
await shot(page, 'story-6a-offer');
await click(page, 'button:has-text("Send to")');
await page.waitForSelector('text=Sent to Norbix', { timeout: 30000 });
await page.waitForTimeout(12000); // Norbix sends and counts
await shot(page, 'story-6b-offer-sent');
const row = await page.locator('tbody tr').first().innerText();
console.warn('latest offer:', row.replace(/\s+/g, ' '));

// ── an owner who said no ─────────────────────────────────────────────
await click(page, 'aside a:has-text("Owners")');
await page.waitForTimeout(1200);
await click(page, 'a:has-text("Sanne de Vries")');
await page.waitForSelector('h1:has-text("Sanne de Vries")');
await page.waitForTimeout(1500);
await shot(page, 'story-7-owner-said-no');
await open(page, ownerUrl.replace(BASE, ''));
await shot(page, 'story-7b-owner-said-yes');
await browser.close();
console.warn('story done');
