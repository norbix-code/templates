// Refreshes src/data/parcel-lockers.json from the carriers' public directories
// (`npm run lockers`). Run it by hand now and then; nothing books a parcel.
//
//   DPD Lithuania: the public "find a parcel locker" page (HTML table)
//   Omniva:        the public locations feed (JSON), Lithuanian lockers only
//
// It refuses to write a directory that suddenly shrank (a changed page layout
// would otherwise wipe the lockers out).

import fs from 'node:fs/promises';
import path from 'node:path';
import { load } from 'cheerio';

const OUTPUT = path.resolve(
  import.meta.dirname,
  '../src/data/parcel-lockers.json',
);
const SOURCES = {
  dpd: 'https://www.dpd.com/lt/lt/dpd-pastomatai/rasti-pastomata/',
  omniva: 'https://www.omniva.ee/locations.json',
};
const MINIMUM = { dpd: 300, omniva: 400 };

// DPD groups the big cities under headings ("… Vilniuje") and writes the
// municipality name ("Vilniaus m.") elsewhere: map both to the plain city name.
const CITY_HEADINGS = {
  Vilniuje: 'Vilnius',
  Kaune: 'Kaunas',
  Klaipėdoje: 'Klaipėda',
  Panevėžyje: 'Panevėžys',
  Šiauliuose: 'Šiauliai',
};
const CITY_ALIASES = {
  'Vilniaus m.': 'Vilnius',
  'Kauno m.': 'Kaunas',
  'Klaipėdos m.': 'Klaipėda',
  'Šiaulių m.': 'Šiauliai',
  'Panevėžio m.': 'Panevėžys',
};

const clean = (v) =>
  typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '';
const city = (v) => CITY_ALIASES[clean(v)] ?? clean(v);

function parseDpd(html) {
  const $ = load(html);
  const lockers = new Map();
  let heading = '';
  for (const node of $('h2,h3,h4,table.supsystic-desktop-price').toArray()) {
    if (node.tagName !== 'table') {
      heading = clean($(node).text());
      continue;
    }
    const groupCity = Object.entries(CITY_HEADINGS).find(([suffix]) =>
      heading.endsWith(suffix),
    )?.[1];
    for (const row of $(node).children('tbody').children('tr').toArray()) {
      const cells = $(row)
        .children('td')
        .toArray()
        .map((c) => clean($(c).text()));
      const code = cells.find((v) => /^LT\d{5}$/.test(v));
      if (!code) continue;
      const postal = /(?:,\s*(?:[A-Z]{2}[-\s]?)?|\bLT[-\s]?)(\d{1,5})\s*$/;
      const raw = cells.find((v) => v !== code && postal.test(v));
      if (!raw) continue;
      lockers.set(code, {
        id: `dpd:${code}`,
        code,
        carrier: 'dpd',
        country: 'LT',
        name: cells[groupCity ? 0 : 1] || '',
        city: city(groupCity || cells[0]),
        address: raw.replace(postal, '').trim(),
        postalCode: raw.match(postal)[1].padStart(5, '0'),
      });
    }
  }
  return [...lockers.values()];
}

function parseOmniva(json) {
  return JSON.parse(json)
    .filter((row) => row?.A0_NAME === 'LT' && String(row.TYPE) === '0')
    .map((row) => {
      const code = clean(String(row.ZIP ?? ''));
      return {
        id: `omniva:${code}`,
        code,
        carrier: 'omniva',
        country: 'LT',
        name: clean(row.NAME),
        city: city(row.A3_NAME || row.A2_NAME),
        address: [row.A5_NAME, row.A7_NAME, row.A8_NAME]
          .map(clean)
          .filter(Boolean)
          .join(' '),
        postalCode: '',
      };
    });
}

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`);
  return response.text();
}

const [dpdHtml, omnivaJson] = await Promise.all([
  download(SOURCES.dpd),
  download(SOURCES.omniva),
]);
const lockers = [...parseDpd(dpdHtml), ...parseOmniva(omnivaJson)].filter(
  (l) => l.name && l.city,
);
lockers.sort(
  (a, b) =>
    a.carrier.localeCompare(b.carrier) ||
    a.city.localeCompare(b.city, 'lt') ||
    a.name.localeCompare(b.name, 'lt'),
);

const counts = { dpd: 0, omniva: 0 };
for (const l of lockers) counts[l.carrier]++;
let previous = { dpd: 0, omniva: 0 };
try {
  for (const l of JSON.parse(await fs.readFile(OUTPUT, 'utf8')).lockers)
    previous[l.carrier]++;
} catch {
  previous = { dpd: 0, omniva: 0 };
}
for (const carrier of ['dpd', 'omniva']) {
  if (
    counts[carrier] < MINIMUM[carrier] ||
    counts[carrier] < previous[carrier] * 0.85
  )
    throw new Error(
      `${carrier}: ${counts[carrier]} lockers (was ${previous[carrier]}). Check the source page; the old file stays.`,
    );
}

await fs.writeFile(
  OUTPUT,
  JSON.stringify(
    { updatedAt: new Date().toISOString(), sources: SOURCES, lockers },
    null,
    1,
  ) + '\n',
);
console.log(
  `Parcel lockers: DPD ${counts.dpd}, Omniva ${counts.omniva} → ${OUTPUT}`,
);
