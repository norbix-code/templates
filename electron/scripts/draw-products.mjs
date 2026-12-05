// Draws the shop's product pictures (`npm run images`): one neutral SVG per
// product and bundle in public/products and public/bundles. No photos are
// copied from anywhere and no brand logos are drawn: each picture is a simple
// drawing of the kind of part (a board, a sensor, a motor, a kit box …).
// Replace them with your own photos any time (the `image` field of a product).

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const catalog = JSON.parse(
  readFileSync(path.join(ROOT, 'setup/seed/catalog.json'), 'utf8'),
);

// A small stable random number per product, so a redraw gives the same picture.
function seeded(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => (h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296;
}

const PCB = {
  'board-uno': '#0E7490',
  'board-mega': '#0E7490',
  'board-nano': '#0F766E',
  'board-pi': '#15803D',
  'board-pi-zero': '#15803D',
  'board-pico': '#166534',
  'board-esp32': '#1E293B',
  'board-microbit': '#0F172A',
  sensor: '#1D4ED8',
  'sensor-ultrasonic': '#1D4ED8',
  driver: '#B91C1C',
};

const pins = (x, y, n, dx = 9, color = '#FACC15') =>
  Array.from(
    { length: n },
    (_, i) =>
      `<rect x="${x + i * dx}" y="${y}" width="5" height="5" rx="1" fill="${color}"/>`,
  ).join('');

const chip = (x, y, w, h) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#111827"/>` +
  pins(x + 4, y - 5, Math.floor((w - 6) / 7), 7, '#CBD5E1') +
  pins(x + 4, y + h, Math.floor((w - 6) / 7), 7, '#CBD5E1');

const usb = (x, y) =>
  `<rect x="${x}" y="${y}" width="30" height="20" rx="3" fill="#CBD5E1" stroke="#94A3B8"/>`;
const traces = (r, x, y, w, h, color) =>
  Array.from({ length: 6 }, () => {
    const x1 = x + r() * w,
      y1 = y + r() * h,
      x2 = x + r() * w;
    return `<path d="M${x1} ${y1} H${x2} V${y + r() * h}" stroke="${color}" stroke-width="2" fill="none" opacity=".45"/>`;
  }).join('');

function board(kind, r) {
  const color = PCB[kind] ?? '#0E7490';
  const sizes = {
    'board-uno': [70, 60, 260, 180],
    'board-mega': [40, 75, 320, 150],
    'board-nano': [120, 105, 160, 90],
    'board-pi': [70, 60, 260, 180],
    'board-pi-zero': [90, 100, 220, 100],
    'board-pico': [110, 95, 180, 110],
    'board-esp32': [115, 80, 170, 140],
    'board-microbit': [100, 70, 200, 160],
  };
  const [x, y, w, h] = sizes[kind] ?? sizes['board-uno'];
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${color}"/>`;
  s += traces(r, x + 10, y + 10, w - 20, h - 20, '#A7F3D0');
  s += pins(x + 14, y + 8, Math.floor((w - 28) / 9));
  if (h > 100) s += pins(x + 14, y + h - 13, Math.floor((w - 28) / 9));
  s += chip(
    x + w * 0.42,
    y + h * 0.35,
    Math.max(34, w * 0.2),
    Math.max(26, h * 0.25),
  );
  if (kind === 'board-pi') {
    s += `<rect x="${x + w - 50}" y="${y + 20}" width="44" height="40" rx="3" fill="#CBD5E1"/><rect x="${x + w - 50}" y="${y + 70}" width="44" height="40" rx="3" fill="#CBD5E1"/><rect x="${x + w - 50}" y="${y + 120}" width="44" height="40" rx="3" fill="#94A3B8"/>`;
    s += `<rect x="${x + 30}" y="${y + 60}" width="50" height="50" rx="4" fill="#E2E8F0"/>`;
  } else if (kind === 'board-microbit') {
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 5; j++)
        s += `<rect x="${x + 70 + i * 13}" y="${y + 40 + j * 13}" width="7" height="7" rx="1" fill="${r() > 0.5 ? '#F87171' : '#475569'}"/>`;
    s += `<circle cx="${x + 30}" cy="${y + 75}" r="13" fill="#E2E8F0"/><circle cx="${x + w - 30}" cy="${y + 75}" r="13" fill="#E2E8F0"/>`;
    s += pins(x + 10, y + h - 14, 20, 9, '#FBBF24');
  } else if (kind === 'board-esp32') {
    s += `<rect x="${x + 30}" y="${y + 14}" width="${w - 60}" height="44" rx="4" fill="#CBD5E1"/><path d="M${x + 40} ${y + 24} h20 v12 h20 v-12 h20 v12" stroke="#64748B" stroke-width="3" fill="none"/>`;
  } else {
    s += usb(x - 8, y + h / 2 - 10);
  }
  if (kind === 'board-uno' || kind === 'board-mega')
    s += `<rect x="${x - 6}" y="${y + h - 50}" width="26" height="30" rx="3" fill="#1F2937"/>`;
  s += `<circle cx="${x + w - 18}" cy="${y + h / 2}" r="4" fill="#34D399"/>`;
  return s;
}

function part(kind, r) {
  switch (kind) {
    case 'sensor-ultrasonic':
      return (
        `<rect x="90" y="95" width="220" height="110" rx="10" fill="#1D4ED8"/>` +
        [150, 250]
          .map(
            (cx) =>
              `<circle cx="${cx}" cy="150" r="38" fill="#CBD5E1"/><circle cx="${cx}" cy="150" r="27" fill="#334155"/><circle cx="${cx}" cy="150" r="12" fill="#64748B"/>`,
          )
          .join('') +
        pins(180, 210, 4, 12)
      );
    case 'sensor':
      return (
        `<rect x="120" y="90" width="160" height="120" rx="10" fill="#1D4ED8"/>` +
        traces(r, 130, 100, 140, 100, '#BFDBFE') +
        `<rect x="175" y="125" width="${30 + r() * 20}" height="${30 + r() * 15}" rx="4" fill="#E2E8F0"/>` +
        pins(140, 195, 6, 14)
      );
    case 'driver':
      return (
        `<rect x="100" y="85" width="200" height="130" rx="10" fill="#B91C1C"/>` +
        chip(170, 130, 60, 40) +
        pins(115, 95, 12, 15) +
        `<rect x="110" y="185" width="40" height="22" rx="3" fill="#2563EB"/><rect x="250" y="185" width="40" height="22" rx="3" fill="#2563EB"/>`
      );
    case 'motor':
      return `<rect x="110" y="120" width="140" height="70" rx="12" fill="#CBD5E1" stroke="#94A3B8" stroke-width="3"/><rect x="250" y="128" width="40" height="54" rx="6" fill="#FBBF24"/><rect x="290" y="148" width="40" height="12" fill="#94A3B8"/><path d="M110 140 h-30 M110 170 h-30" stroke="#EF4444" stroke-width="4"/>`;
    case 'servo':
      return `<rect x="120" y="110" width="160" height="90" rx="8" fill="#1E40AF"/><rect x="100" y="135" width="200" height="14" rx="4" fill="#1E3A8A"/><circle cx="170" cy="105" r="22" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="3"/><rect x="160" y="70" width="80" height="16" rx="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="3"/><path d="M280 175 C320 175 320 215 350 215" stroke="#F97316" stroke-width="5" fill="none"/>`;
    case 'stepper':
      return `<rect x="130" y="80" width="140" height="140" rx="10" fill="#334155"/><rect x="140" y="90" width="120" height="120" rx="8" fill="#475569"/><circle cx="200" cy="150" r="22" fill="#CBD5E1"/><rect x="195" y="50" width="10" height="40" fill="#94A3B8"/><path d="M270 190 C310 190 310 230 350 230" stroke="#F97316" stroke-width="4" fill="none"/>`;
    case 'chassis':
      return `<rect x="90" y="110" width="220" height="90" rx="14" fill="#F59E0B" opacity=".85"/><circle cx="120" cy="205" r="30" fill="#1F2937"/><circle cx="280" cy="205" r="30" fill="#1F2937"/><circle cx="120" cy="205" r="12" fill="#FBBF24"/><circle cx="280" cy="205" r="12" fill="#FBBF24"/><rect x="150" y="120" width="100" height="40" rx="6" fill="#0E7490"/>`;
    case 'kit-box':
      return `<path d="M90 120 L200 80 L310 120 L310 220 L200 250 L90 220 Z" fill="#F59E0B"/><path d="M90 120 L200 160 L310 120 L200 80 Z" fill="#FCD34D"/><path d="M200 160 V250" stroke="#B45309" stroke-width="3"/><rect x="120" y="150" width="60" height="40" rx="6" fill="#0E7490" transform="skewY(18)" opacity=".9"/>`;
    case 'psu':
      return `<rect x="130" y="100" width="110" height="110" rx="20" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="4"/><rect x="155" y="80" width="12" height="25" fill="#94A3B8"/><rect x="200" y="80" width="12" height="25" fill="#94A3B8"/><path d="M240 160 C300 160 290 230 330 230" stroke="#334155" stroke-width="7" fill="none"/><rect x="320" y="222" width="24" height="16" rx="3" fill="#475569"/>`;
    case 'case':
      return `<rect x="100" y="90" width="200" height="130" rx="18" fill="${r() > 0.5 ? '#EF4444' : '#1F2937'}"/><rect x="100" y="90" width="200" height="34" rx="16" fill="#F8FAFC" opacity=".9"/><circle cx="200" cy="165" r="30" fill="#0F172A" opacity=".5"/>`;
    case 'cooler':
      return (
        `<rect x="120" y="100" width="160" height="110" rx="8" fill="#94A3B8"/>` +
        Array.from(
          { length: 9 },
          (_, i) =>
            `<rect x="${130 + i * 16}" y="108" width="8" height="94" fill="#CBD5E1"/>`,
        ).join('') +
        `<circle cx="200" cy="155" r="38" fill="#1F2937"/><circle cx="200" cy="155" r="10" fill="#475569"/>`
      );
    case 'sdcard':
      return (
        `<path d="M150 80 H250 L270 100 V230 H150 Z" fill="#1F2937"/><rect x="160" y="95" width="80" height="60" rx="4" fill="#F97316"/>` +
        pins(160, 205, 8, 11, '#FACC15')
      );
    case 'breadboard':
      return (
        `<rect x="60" y="90" width="280" height="130" rx="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="3"/><path d="M70 152 H330" stroke="#CBD5E1" stroke-width="6"/>` +
        Array.from({ length: 10 }, (_, j) =>
          Array.from(
            { length: 26 },
            (_, i) =>
              `<rect x="${75 + i * 10}" y="${100 + j * 11 + (j > 4 ? 10 : 0)}" width="4" height="4" fill="#64748B"/>`,
          ).join(''),
        ).join('') +
        `<path d="M75 96 H325" stroke="#EF4444" stroke-width="2"/><path d="M75 214 H325" stroke="#2563EB" stroke-width="2"/>`
      );
    case 'wires':
      return ['#EF4444', '#F59E0B', '#22C55E', '#3B82F6', '#A855F7', '#0F172A']
        .map(
          (c, i) =>
            `<path d="M${90 + i * 10} 90 C ${140 + i * 20} 160, ${220 - i * 10} 120, ${300 - i * 8} 220" stroke="${c}" stroke-width="6" fill="none" stroke-linecap="round"/>`,
        )
        .join('');
    case 'components':
      return (
        Array.from(
          { length: 5 },
          (_, i) =>
            `<rect x="${100 + i * 45}" y="140" width="30" height="12" rx="6" fill="#D6B98C"/><rect x="${106 + i * 45}" y="140" width="3" height="12" fill="${['#A16207', '#000', '#DC2626', '#2563EB', '#16A34A'][i]}"/><path d="M${100 + i * 45} 146 h-12 M${130 + i * 45} 146 h12" stroke="#94A3B8" stroke-width="2"/>`,
        ).join('') +
        ['#EF4444', '#22C55E', '#FACC15', '#3B82F6']
          .map(
            (c, i) =>
              `<circle cx="${140 + i * 40}" cy="200" r="11" fill="${c}"/><path d="M${136 + i * 40} 211 v20 M${144 + i * 40} 211 v14" stroke="#94A3B8" stroke-width="2"/>`,
          )
          .join('')
      );
    case 'tool':
      return `<rect x="90" y="150" width="150" height="24" rx="12" fill="#1F2937"/><rect x="240" y="155" width="70" height="14" fill="#94A3B8"/><path d="M310 162 L345 162" stroke="#CBD5E1" stroke-width="4"/><path d="M110 205 C 160 240, 240 180, 300 220" stroke="#64748B" stroke-width="5" fill="none"/>`;
    default:
      return board(kind, r);
  }
}

function svg(seed, kind, background) {
  const r = seeded(seed);
  const body = kind.startsWith('board-') ? board(kind, r) : part(kind, r);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" role="img">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${background[0]}"/><stop offset="1" stop-color="${background[1]}"/></linearGradient></defs>
<rect width="400" height="300" fill="url(#bg)"/>
<g opacity=".08" stroke="#0F172A">${Array.from({ length: 9 }, (_, i) => `<path d="M0 ${i * 40} H400"/><path d="M${i * 50} 0 V300"/>`).join('')}</g>
<ellipse cx="200" cy="255" rx="140" ry="14" fill="#0F172A" opacity=".08"/>
${body}
</svg>
`;
}

const BACKGROUNDS = {
  microcontrollers: ['#EFF6FF', '#DBEAFE'],
  'single-board-computers': ['#ECFDF5', '#D1FAE5'],
  sensors: ['#F0F9FF', '#E0F2FE'],
  'motors-robotics': ['#FFF7ED', '#FFEDD5'],
  'learning-kits': ['#FEFCE8', '#FEF3C7'],
  accessories: ['#F8FAFC', '#E2E8F0'],
};

mkdirSync(path.join(ROOT, 'public/products'), { recursive: true });
mkdirSync(path.join(ROOT, 'public/bundles'), { recursive: true });
for (const p of catalog.products)
  writeFileSync(
    path.join(ROOT, 'public/products', `${p.slug}.svg`),
    svg(p.slug, p.kind, BACKGROUNDS[p.category] ?? BACKGROUNDS.accessories),
  );

// A bundle picture: its first three parts side by side, smaller.
const kindOf = Object.fromEntries(
  catalog.products.flatMap((p) => p.variants.map((v) => [v.sku, p.kind])),
);
for (const b of catalog.bundles) {
  const kinds = [...new Set(b.items.map((i) => kindOf[i.sku]))].slice(0, 3);
  const parts = kinds
    .map((kind, i) => {
      const inner = svg(`${b.slug}-${i}`, kind, ['#fff', '#fff']).replace(
        /<svg[^>]*>|<\/svg>|<defs>.*?<\/defs>|<rect width="400" height="300"[^>]*\/>/gs,
        '',
      );
      return `<g transform="translate(${[10, 140, 80][i]} ${[40, 40, 120][i]}) scale(.62)">${inner}</g>`;
    })
    .join('');
  writeFileSync(
    path.join(ROOT, 'public/bundles', `${b.slug}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" role="img"><defs><linearGradient id="bb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF7ED"/><stop offset="1" stop-color="#DBEAFE"/></linearGradient></defs><rect width="400" height="300" fill="url(#bb)"/>${parts}</svg>\n`,
  );
}
console.log(
  `Drew ${catalog.products.length} products and ${catalog.bundles.length} bundles.`,
);
