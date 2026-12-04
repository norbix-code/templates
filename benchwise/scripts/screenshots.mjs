// Screenshots of every Benchwise screen the video needs, into screenshots/.
// Needs the running app (`npm run dev`) and demo-logins.local.
//
//   node scripts/screenshots.mjs            all screens
//   node scripts/screenshots.mjs careers    only names that contain "careers"

import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { settings as env } from '../setup/lib/norbix.mjs';

const APP = env.APP_URL || 'http://localhost:3214';
const OUT = 'screenshots';
const only = process.argv[2] ?? '';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();

async function page(width = 1440, height = 900) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
  });
  return context.newPage();
}

async function shot(p, name, full = false) {
  if (only && !name.includes(only)) return;
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
  console.warn('saved', `${OUT}/${name}.png`);
}

async function signIn(p, email) {
  await p.goto(`${APP}/sign-in`);
  await p.getByLabel('Email or Username').fill(email);
  await p.getByLabel('Password').fill(env.PASSWORD);
  await p.getByRole('button', { name: 'Sign in' }).click();
  await p.waitForURL(`${APP}/`);
  await p.waitForLoadState('networkidle');
}

// 1. The public careers page, empty and filled in.
{
  const p = await page();
  await p.goto(`${APP}/careers`);
  await p.getByText('Coming up').waitFor();
  await p.waitForLoadState('networkidle');
  await shot(p, '01-careers');
  await p.getByLabel('Your name').fill('Sanne de Graaf');
  await p.getByLabel('Email').fill('sanne.de.graaf@example.com');
  await p.getByLabel('City').fill('Utrecht');
  await p.getByLabel('Country').fill('Netherlands');
  await p
    .locator('input[type=file]')
    .setInputFiles('demo-files/cvs/CV Sanne de Graaf.pdf');
  await shot(p, '02-careers-filled');
  const phone = await page(390, 844);
  await phone.goto(`${APP}/careers`);
  await phone.getByText('Coming up').waitFor();
  await shot(phone, '03-careers-phone', true);
}

// 2. Hannah: candidates, one opened, projects, interviews.
{
  const p = await page();
  await signIn(p, env.HR_EMAIL);
  await shot(p, '10-hannah-candidates');
  const first = p.getByTestId('application-row').first();
  if (await first.count()) {
    await first.click();
    await shot(p, '11-hannah-candidate-detail');
  }
  await p.goto(`${APP}/projects`);
  await p.waitForLoadState('networkidle');
  await shot(p, '12-hannah-projects', true);
  await p.goto(`${APP}/interviews`);
  await p.waitForLoadState('networkidle');
  await shot(p, '13-hannah-interviews');
}

// 3. A project lead (Joost): his projects with the matches, his interviews.
{
  const p = await page();
  await signIn(p, env.LEAD_1_EMAIL);
  await shot(p, '20-lead-projects', true);
  await p.goto(`${APP}/interviews`);
  await p.waitForLoadState('networkidle');
  await shot(p, '21-lead-interviews');
  const read = p.getByRole('button', { name: 'Read the summary' }).first();
  if (await read.count()) {
    await read.click();
    await shot(p, '22-lead-interview-summary', true);
  }
}

await browser.close();
