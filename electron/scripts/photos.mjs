// Licensed product photos: `npm run photos` reads setup/seed/photos.json
// (one entry per product: where the photo comes from, its author and licence)
// and keeps a re-encoded copy in setup/seed/photos/<slug>.jpg (at most 800 px,
// JPEG). Only Wikimedia Commons uploads and the brand domains
// named in photos.json are fetched. `npm run setup` puts the copies in the
// files storage; `npm run seed` writes the credit onto the product.
//
// Re-encoding uses macOS `sips`. Elsewhere, keep the committed copies.

import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIST = path.join(ROOT, 'setup/seed/photos.json');
const OUT = path.join(ROOT, 'setup/seed/photos');
const force = process.argv.includes('--force');

const photos = JSON.parse(readFileSync(LIST, 'utf8'));
const allowed = new Set(['upload.wikimedia.org', ...(photos.brandHosts ?? [])]);
const tmp = mkdtempSync(path.join(os.tmpdir(), 'photos-'));
mkdirSync(OUT, { recursive: true });

let made = 0;
for (const [slug, p] of Object.entries(photos.products)) {
  const target = path.join(OUT, `${slug}.jpg`);
  if (existsSync(target) && !force) continue;
  const url = new URL(p.image_url);
  if (url.protocol !== 'https:' || !allowed.has(url.hostname))
    throw new Error(`${slug}: ${url.hostname} is not an allowed photo host`);
  let res;
  for (let tries = 0; ; tries++) {
    res = await fetch(url, {
      headers: { 'User-Agent': 'ElectronShopTemplate/1.0 (product photos)' },
    });
    // Too many requests: wait as long as the host asks (or 30 s), a few times.
    if (res.status !== 429 || tries >= 4) break;
    const wait = Number(res.headers.get('retry-after')) || 30;
    console.log(`  (the host asks to slow down: waiting ${wait} s)`);
    await new Promise((ok) => setTimeout(ok, wait * 1000));
  }
  if (!res.ok) throw new Error(`${slug}: ${res.status} for ${url}`);
  const type = res.headers.get('content-type') ?? '';
  if (!/^image\/(jpeg|png|webp|svg\+xml)/.test(type))
    throw new Error(`${slug}: not an image (${type})`);
  let raw = path.join(tmp, `${slug}.${type.includes('svg') ? 'svg' : 'src'}`);
  writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
  // An SVG (Arduino's official board drawings) is drawn to a 1000 px PNG first
  // with macOS Quick Look, so what the shop serves is a plain image.
  if (raw.endsWith('.svg')) {
    const q = spawnSync('qlmanage', ['-t', '-s', '1000', '-o', tmp, raw], {
      encoding: 'utf8',
    });
    raw = `${raw}.png`;
    if (q.status !== 0 || !existsSync(raw))
      throw new Error(`${slug}: could not draw the SVG`);
  }
  // Re-encode: a fresh JPEG at most 800 px on its long side (the shop serves it as is).
  const r = spawnSync(
    'sips',
    [
      '-s',
      'format',
      'jpeg',
      '-s',
      'formatOptions',
      '76',
      '-Z',
      '800',
      raw,
      '--out',
      target,
    ],
    { encoding: 'utf8' },
  );
  if (r.status !== 0) throw new Error(`${slug}: sips failed: ${r.stderr}`);
  made++;
  console.log(`  ${slug}.jpg from ${url.hostname}`);
  await new Promise((ok) => setTimeout(ok, 4000)); // gentle on the host
}
console.log(
  `${made} photos fetched; ${Object.keys(photos.products).length} listed in setup/seed/photos.json.`,
);
