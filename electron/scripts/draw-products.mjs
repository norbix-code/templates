// Draws the shop's product pictures (`npm run images`): one SVG per product
// and bundle in public/products and public/bundles.
//
// Each picture is a neutral "studio" render: the part seen straight from above,
// the same scale and the same soft light and shadow across the catalogue, on a
// transparent background (the shop puts it on a light, tinted card). No photos
// are copied from anywhere and no brand logos or names are drawn. Replace any
// of them with your own photo through the product's `image` field.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { MAKER_PARTS } from './draw-maker.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const catalog = JSON.parse(
  readFileSync(path.join(ROOT, 'setup/seed/catalog.json'), 'utf8'),
);

// A stable random number per picture, so a redraw gives the same image.
function seeded(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => (h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296;
}

// ── shared definitions: light, metal, plastic ────────────────────────────────
const DEFS = `<defs>
  <filter id="shadow" x="-20%" y="-20%" width="140%" height="150%">
    <feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#0f172a" flood-opacity=".18"/>
    <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#0f172a" flood-opacity=".22"/>
  </filter>
  <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient>
  <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#f1f5f9"/><stop offset=".5" stop-color="#cbd5e1"/><stop offset="1" stop-color="#94a3b8"/></linearGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fde68a"/><stop offset="1" stop-color="#ca8a04"/></linearGradient>
  <linearGradient id="black" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#374151"/><stop offset="1" stop-color="#111827"/></linearGradient>
  <linearGradient id="white" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e2e8f0"/></linearGradient>
</defs>`;

// ── parts ────────────────────────────────────────────────────────────────────
const rect = (x, y, w, h, fill, r = 0, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;

function pcb(x, y, w, h, color, r = 18) {
  const holes = [
    [x + 22, y + 22],
    [x + w - 22, y + 22],
    [x + 22, y + h - 22],
    [x + w - 22, y + h - 22],
  ]
    .map(
      ([cx, cy]) =>
        `<circle cx="${cx}" cy="${cy}" r="11" fill="#e2e8f0"/><circle cx="${cx}" cy="${cy}" r="6" fill="#f8fafc"/>`,
    )
    .join('');
  return (
    rect(x, y, w, h, color, r) +
    rect(
      x + 6,
      y + 6,
      w - 12,
      h - 12,
      'none',
      r - 4,
      'stroke="#ffffff" stroke-opacity=".12" stroke-width="2"',
    ) +
    holes
  );
}
const finish = (x, y, w, h, r = 18) => rect(x, y, w, h, 'url(#sheen)', r);

function header(x, y, n, vertical = false, pitch = 16) {
  const w = vertical ? 18 : n * pitch + 4;
  const h = vertical ? n * pitch + 4 : 18;
  let s = rect(x, y, w, h, 'url(#black)', 2);
  for (let i = 0; i < n; i++) {
    const px = vertical ? x + 5 : x + 7 + i * pitch;
    const py = vertical ? y + 7 + i * pitch : y + 5;
    s += rect(px, py, 7, 7, 'url(#gold)', 1);
  }
  return s;
}
const pads = (x, y, n, pitch = 16) =>
  Array.from(
    { length: n },
    (_, i) =>
      `<circle cx="${x + i * pitch}" cy="${y}" r="5" fill="url(#gold)"/>`,
  ).join('');

function chip(x, y, w, h, legs = true) {
  let s = '';
  if (legs) {
    const n = Math.max(3, Math.floor((w - 12) / 10));
    for (let i = 0; i < n; i++) {
      s +=
        rect(x + 8 + i * ((w - 16) / (n - 1)) - 2, y - 6, 4, 8, '#cbd5e1') +
        rect(x + 8 + i * ((w - 16) / (n - 1)) - 2, y + h - 2, 4, 8, '#cbd5e1');
    }
  }
  return (
    s +
    rect(x, y, w, h, 'url(#black)', 4) +
    `<circle cx="${x + 9}" cy="${y + 9}" r="3" fill="#4b5563"/>`
  );
}
const usbc = (x, y) =>
  rect(x, y, 34, 16, 'url(#metal)', 8) +
  rect(x + 6, y + 5, 22, 6, '#475569', 3);
const jack = (x, y) =>
  rect(x, y, 48, 36, 'url(#black)', 3) +
  `<circle cx="${x + 30}" cy="${y + 18}" r="8" fill="#1f2937"/>`;
const usba = (x, y) =>
  rect(x, y, 70, 58, 'url(#metal)', 3) +
  rect(x + 10, y + 12, 50, 12, '#1e40af', 2) +
  rect(x + 10, y + 34, 50, 12, '#1e40af', 2);
const eth = (x, y) =>
  rect(x, y, 70, 64, 'url(#metal)', 3) +
  rect(x + 14, y + 14, 42, 36, '#1f2937', 2);
const microhdmi = (x, y) => rect(x, y, 26, 14, 'url(#metal)', 3);
const crystal = (x, y) =>
  `<rect x="${x}" y="${y}" width="40" height="16" rx="8" fill="url(#metal)"/>`;
const led = (x, y, c) => rect(x, y, 10, 6, c, 1);
const button = (x, y) =>
  rect(x, y, 30, 30, 'url(#metal)', 3) +
  `<circle cx="${x + 15}" cy="${y + 15}" r="9" fill="#1f2937"/>`;
const cap = (x, y, r = 14) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#metal)"/><path d="M${x - r * 0.7} ${y - r * 0.7} A ${r} ${r} 0 0 0 ${x - r * 0.7} ${y + r * 0.7}" stroke="#1f2937" stroke-width="5" fill="none"/>`;
const smd = (r, x, y, w, h) =>
  Array.from({ length: 10 }, () =>
    rect(x + r() * w, y + r() * h, 8, 5, r() > 0.5 ? '#78350f' : '#cbd5e1', 1),
  ).join('');
const traces = (r, x, y, w, h) =>
  Array.from({ length: 7 }, () => {
    const x1 = x + r() * w,
      y1 = y + r() * h;
    return `<path d="M${x1} ${y1} h${(r() - 0.5) * w * 0.6} v${(r() - 0.5) * h * 0.6}" stroke="#ffffff" stroke-opacity=".10" stroke-width="3" fill="none"/>`;
  }).join('');
const wire = (d, c, w = 7) =>
  `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;

// ── products, by kind ────────────────────────────────────────────────────────
const BOARDS = {
  'board-uno': (r) =>
    pcb(150, 230, 500, 360, '#0e7490') +
    traces(r, 160, 240, 480, 340) +
    header(260, 248, 18) +
    header(330, 554, 14) +
    usbc(130, 300) +
    jack(130, 470) +
    chip(400, 380, 110, 70) +
    chip(250, 330, 50, 50) +
    crystal(330, 470) +
    smd(r, 380, 290, 180, 60) +
    button(560, 300) +
    led(560, 470, '#22c55e') +
    led(560, 490, '#f59e0b') +
    finish(150, 230, 500, 360),
  'board-mega': (r) =>
    pcb(80, 270, 640, 290, '#0e7490') +
    traces(r, 90, 280, 620, 270) +
    header(190, 286, 24) +
    header(260, 526, 22) +
    header(680, 330, 12, true) +
    usbc(62, 330) +
    jack(62, 460) +
    chip(400, 370, 120, 80) +
    crystal(300, 420) +
    smd(r, 220, 350, 160, 120) +
    finish(80, 270, 640, 290),
  'board-nano': (r) =>
    pcb(200, 330, 400, 150, '#0f766e', 12) +
    header(230, 334, 15) +
    header(230, 458, 15) +
    usbc(182, 397) +
    chip(390, 380, 64, 50) +
    smd(r, 280, 375, 90, 50) +
    led(520, 380, '#22c55e') +
    finish(200, 330, 400, 150, 12),
  'board-pi': (r) =>
    pcb(130, 230, 540, 360, '#15803d') +
    traces(r, 140, 240, 520, 340) +
    header(200, 246, 20) +
    header(200, 266, 20) +
    usba(600, 270) +
    usba(600, 360) +
    eth(600, 470) +
    chip(320, 360, 130, 130) +
    chip(480, 370, 70, 90, false) +
    microhdmi(240, 572) +
    microhdmi(300, 572) +
    usbc(160, 572) +
    smd(r, 200, 320, 100, 220) +
    finish(130, 230, 540, 360),
  'board-pi-zero': (r) =>
    pcb(160, 320, 480, 170, '#15803d', 14) +
    header(210, 330, 20) +
    header(210, 350, 20) +
    chip(330, 400, 90, 60) +
    microhdmi(220, 474) +
    usbc(470, 470) +
    usbc(540, 470) +
    smd(r, 440, 390, 150, 50) +
    finish(160, 320, 480, 170, 14),
  'board-pico': (r) =>
    pcb(210, 300, 380, 200, '#166534', 12) +
    pads(234, 312, 20, 17) +
    pads(234, 488, 20, 17) +
    usbc(192, 392) +
    chip(360, 360, 80, 80) +
    crystal(470, 380) +
    button(480, 430) +
    smd(r, 260, 350, 80, 100) +
    finish(210, 300, 380, 200, 12),
  'board-esp32': (r) =>
    pcb(250, 200, 300, 420, '#1e293b', 12) +
    header(258, 260, 18, true) +
    header(524, 260, 18, true) +
    rect(300, 220, 200, 170, 'url(#metal)', 6) +
    rect(310, 230, 180, 150, '#cbd5e1', 4) +
    usbc(300, 598) +
    usbc(470, 598) +
    button(310, 540) +
    button(460, 540) +
    smd(r, 300, 420, 200, 100) +
    finish(250, 200, 300, 420, 12),
  'board-microbit': (r) => {
    let s =
      pcb(180, 250, 440, 330, '#111827', 22) +
      rect(180, 540, 440, 40, 'url(#gold)', 0);
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 5; j++)
        s += rect(
          330 + i * 30,
          320 + j * 30,
          12,
          18,
          r() > 0.45 ? '#ef4444' : '#7f1d1d',
          2,
        );
    s += `<circle cx="240" cy="400" r="26" fill="url(#black)" stroke="#475569" stroke-width="4"/><circle cx="560" cy="400" r="26" fill="url(#black)" stroke="#475569" stroke-width="4"/>`;
    for (let i = 0; i < 5; i++)
      s += `<circle cx="${230 + i * 85}" cy="560" r="14" fill="#f8fafc"/>`;
    return s + finish(180, 250, 440, 330, 22);
  },
};

const PARTS = {
  'sensor-pir': () =>
    pcb(230, 260, 340, 300, '#15803d', 12) +
    `<circle cx="400" cy="400" r="130" fill="url(#white)"/>` +
    Array.from(
      { length: 6 },
      (_, i) =>
        `<circle cx="400" cy="400" r="${20 + i * 20}" fill="none" stroke="#cbd5e1" stroke-width="2"/>`,
    ).join('') +
    `<circle cx="300" cy="530" r="14" fill="#f97316"/><circle cx="500" cy="530" r="14" fill="#f97316"/>`,
  'sensor-soil': () =>
    `<path d="M300 180 H500 V470 L440 640 H360 L300 470 Z" fill="#111827"/><path d="M320 200 H480 V460 L430 610 H370 L320 460 Z" fill="none" stroke="#ffffff" stroke-opacity=".15" stroke-width="3"/>` +
    rect(340, 210, 120, 80, 'url(#black)', 6) +
    rect(360, 320, 80, 14, '#facc15', 3, 'opacity=".8"') +
    header(345, 180, 3, false, 36),
  'sensor-probe': () =>
    wire('M200 300 C 360 260, 380 520, 560 470', '#111827', 14) +
    rect(540, 440, 180, 52, 'url(#metal)', 26) +
    [
      ['#ef4444', 230],
      ['#facc15', 250],
      ['#111827', 270],
    ]
      .map(([c, y]) => wire(`M200 300 L120 ${y}`, c, 6))
      .join(''),
  'sensor-line': () =>
    pcb(140, 330, 520, 140, '#1d4ed8', 10) +
    Array.from(
      { length: 5 },
      (_, i) =>
        rect(180 + i * 95, 350, 60, 40, 'url(#black)', 6) +
        `<circle cx="${196 + i * 95}" cy="370" r="9" fill="#60a5fa"/><circle cx="${224 + i * 95}" cy="370" r="9" fill="#1f2937"/>`,
    ).join('') +
    header(300, 430, 8),
  'sensor-dht': () =>
    rect(300, 220, 200, 300, 'url(#white)', 10) +
    Array.from({ length: 8 }, (_, i) =>
      rect(330, 260 + i * 28, 140, 12, '#cbd5e1', 6),
    ).join('') +
    rect(330, 520, 140, 60, '#1d4ed8', 4) +
    header(350, 570, 3, false, 36),
  'sensor-ultrasonic': () =>
    pcb(170, 290, 460, 210, '#1d4ed8', 12) +
    [290, 510]
      .map(
        (cx) =>
          `<circle cx="${cx}" cy="395" r="88" fill="url(#metal)"/><circle cx="${cx}" cy="395" r="70" fill="#1f2937"/><circle cx="${cx}" cy="395" r="70" fill="none" stroke="#475569" stroke-width="2" stroke-dasharray="3 6"/>`,
      )
      .join('') +
    crystal(380, 300) +
    header(355, 470, 4, false, 22) +
    finish(170, 290, 460, 210, 12),
  sensor: (r) => {
    const w = 260 + Math.floor(r() * 60),
      h = 200 + Math.floor(r() * 40),
      x = 400 - w / 2,
      y = 400 - h / 2;
    return (
      pcb(x, y, w, h, r() > 0.5 ? '#1d4ed8' : '#7c3aed', 12) +
      traces(r, x + 10, y + 10, w - 20, h - 20) +
      rect(380, 360, 44, 44, 'url(#metal)', 4) +
      smd(r, x + 30, y + 30, w - 60, 40) +
      header(x + 30, y + h - 30, Math.floor((w - 60) / 16)) +
      finish(x, y, w, h, 12)
    );
  },
  driver: (r) =>
    pcb(220, 250, 360, 320, '#b91c1c', 12) +
    rect(300, 300, 200, 150, 'url(#black)', 6) +
    Array.from({ length: 9 }, (_, i) =>
      rect(305 + i * 22, 290, 14, 160, '#111827', 2),
    ).join('') +
    [250, 470]
      .map(
        (x) =>
          rect(x, 470, 80, 60, '#2563eb', 4) +
          `<circle cx="${x + 22}" cy="500" r="10" fill="url(#metal)"/><circle cx="${x + 58}" cy="500" r="10" fill="url(#metal)"/>`,
      )
      .join('') +
    cap(560, 290) +
    smd(r, 260, 360, 30, 80) +
    finish(220, 250, 360, 320, 12),
  motor: () =>
    rect(180, 330, 300, 150, 'url(#metal)', 70) +
    rect(470, 340, 110, 130, '#facc15', 10) +
    rect(580, 395, 70, 20, 'url(#metal)', 4) +
    wire('M180 380 C 120 380, 130 300, 90 290', '#ef4444', 6) +
    wire('M180 430 C 110 440, 120 500, 80 520', '#111827', 6),
  servo: () =>
    rect(230, 300, 300, 200, '#1e3a8a', 14) +
    rect(190, 370, 380, 46, '#1e40af', 10) +
    `<circle cx="300" cy="300" r="44" fill="url(#white)"/>` +
    rect(250, 280, 220, 36, 'url(#white)', 18) +
    `<circle cx="300" cy="300" r="10" fill="url(#metal)"/>` +
    wire('M530 470 C 600 470, 610 560, 680 580', '#92400e', 6) +
    wire('M530 480 C 595 485, 600 570, 676 595', '#ef4444', 6) +
    wire('M530 490 C 590 500, 590 580, 672 610', '#f59e0b', 6),
  stepper: () =>
    rect(240, 240, 320, 320, '#1f2937', 18) +
    rect(260, 260, 280, 280, '#374151', 12) +
    `<circle cx="400" cy="400" r="70" fill="url(#metal)"/><circle cx="400" cy="400" r="18" fill="#94a3b8"/>` +
    [
      [262, 262],
      [518, 262],
      [262, 518],
      [518, 518],
    ]
      .map(
        ([x, y]) =>
          `<circle cx="${x + 10}" cy="${y + 10}" r="9" fill="#111827"/>`,
      )
      .join('') +
    wire('M560 470 C 630 470, 640 560, 700 600', '#111827', 6) +
    wire('M560 490 C 625 495, 630 580, 690 620', '#2563eb', 6),
  chassis: () =>
    rect(160, 250, 480, 300, 'url(#black)', 40) +
    rect(190, 280, 420, 240, '#1f2937', 30) +
    [
      [110, 230],
      [610, 230],
      [110, 470],
      [610, 470],
    ]
      .slice(0, 4)
      .map(
        ([x, y]) =>
          rect(x, y, 80, 110, '#111827', 18) +
          rect(x + 10, y + 10, 60, 90, '#374151', 12),
      )
      .join('') +
    rect(320, 330, 160, 70, '#facc15', 8) +
    rect(330, 430, 140, 50, 'url(#metal)', 6),
  'kit-box': (r) => {
    const tone = ['#0e7490', '#1d4ed8', '#0f766e', '#7c3aed', '#c2410c'][
      Math.floor(r() * 5)
    ];
    return (
      rect(150, 220, 500, 380, tone, 16) +
      rect(150, 220, 500, 380, 'url(#sheen)', 16) +
      rect(190, 260, 260, 26, '#ffffff', 6, 'opacity=".9"') +
      rect(190, 300, 180, 14, '#ffffff', 6, 'opacity=".55"') +
      `<g opacity=".35" stroke="#fff" stroke-width="4" fill="none"><path d="M200 520 h120 v-60 h120"/><path d="M380 560 h160 v-120"/><circle cx="560" cy="430" r="12"/><circle cx="320" cy="460" r="10"/></g>` +
      rect(460, 250, 150, 150, '#ffffff', 12, 'opacity=".18"')
    );
  },
  psu: (r) => {
    const c = r() > 0.5 ? 'url(#white)' : 'url(#black)';
    return (
      rect(220, 260, 220, 260, c, 40) +
      rect(290, 210, 18, 60, 'url(#metal)', 4) +
      rect(352, 210, 18, 60, 'url(#metal)', 4) +
      wire('M440 420 C 560 420, 520 600, 640 600', '#1f2937', 12) +
      rect(630, 585, 50, 30, '#334155', 6)
    );
  },
  case: (r) => {
    const red = r() > 0.5;
    return (
      rect(170, 240, 460, 340, red ? '#dc2626' : '#111827', 34) +
      rect(200, 270, 400, 280, red ? '#f8fafc' : '#1f2937', 24) +
      `<circle cx="400" cy="410" r="70" fill="${red ? '#e2e8f0' : '#111827'}"/>` +
      Array.from({ length: 7 }, (_, i) =>
        rect(345, 360 + i * 15, 110, 6, red ? '#cbd5e1' : '#374151', 3),
      ).join('')
    );
  },
  cooler: () =>
    rect(220, 250, 360, 300, 'url(#metal)', 10) +
    Array.from({ length: 12 }, (_, i) =>
      rect(235 + i * 28, 265, 14, 270, '#cbd5e1', 3),
    ).join('') +
    `<circle cx="400" cy="400" r="100" fill="url(#black)"/><circle cx="400" cy="400" r="26" fill="#374151"/>` +
    Array.from(
      { length: 7 },
      (_, i) =>
        `<path d="M400 400 L${400 + 90 * Math.cos((i * 2 * Math.PI) / 7)} ${400 + 90 * Math.sin((i * 2 * Math.PI) / 7)}" stroke="#4b5563" stroke-width="10"/>`,
    ).join(''),
  sdcard: () =>
    `<path d="M300 220 H480 L520 260 V580 H300 Z" fill="url(#black)"/>` +
    rect(320, 250, 170, 170, '#ea580c', 6) +
    rect(340, 280, 120, 20, '#fff', 4, 'opacity=".8"') +
    Array.from({ length: 8 }, (_, i) =>
      rect(318 + i * 24, 520, 14, 40, 'url(#gold)', 2),
    ).join(''),
  breadboard: () => {
    let s =
      rect(110, 260, 580, 290, 'url(#white)', 10) +
      rect(130, 395, 540, 20, '#e2e8f0', 4);
    for (let row = 0; row < 10; row++)
      for (let col = 0; col < 30; col++)
        s += rect(
          140 + col * 17.5,
          290 + row * 20 + (row > 4 ? 32 : 0),
          7,
          7,
          '#475569',
          1,
        );
    return (
      s +
      rect(130, 270, 540, 4, '#ef4444', 2) +
      rect(130, 532, 540, 4, '#2563eb', 2)
    );
  },
  wires: () =>
    [
      '#ef4444',
      '#f97316',
      '#eab308',
      '#22c55e',
      '#3b82f6',
      '#a855f7',
      '#111827',
      '#f8fafc',
    ]
      .map(
        (c, i) =>
          wire(
            `M${190 + i * 14} 230 C ${300 + i * 20} 380, ${460 - i * 10} 330, ${560 - i * 10} 560`,
            c,
            9,
          ) +
          rect(176 + i * 14, 200, 28, 40, 'url(#black)', 4) +
          rect(548 - i * 10, 556, 28, 40, 'url(#black)', 4),
      )
      .join(''),
  components: () => {
    let s = '';
    for (let i = 0; i < 6; i++) {
      const y = 280 + i * 30;
      s +=
        wire(`M200 ${y} H600`, '#94a3b8', 3) +
        rect(360, y - 10, 80, 20, '#d6b98c', 10) +
        [370, 388, 404, 420]
          .map((x, k) =>
            rect(
              x,
              y - 10,
              6,
              20,
              ['#a16207', '#111827', '#dc2626', '#ca8a04'][(k + i) % 4],
            ),
          )
          .join('');
    }
    return (
      s +
      ['#ef4444', '#22c55e', '#eab308', '#3b82f6', '#f8fafc']
        .map(
          (c, i) =>
            `<circle cx="${250 + i * 75}" cy="520" r="24" fill="${c}" stroke="#cbd5e1" stroke-width="3"/>` +
            wire(
              `M${244 + i * 75} 544 v50 M${256 + i * 75} 544 v40`,
              '#94a3b8',
              3,
            ),
        )
        .join('')
    );
  },
  tool: () =>
    rect(160, 380, 300, 54, 'url(#black)', 27) +
    rect(460, 392, 160, 30, 'url(#metal)', 6) +
    wire('M620 407 L690 407', '#cbd5e1', 6) +
    wire(
      'M170 407 C 120 407, 120 560, 220 560 C 320 560, 330 620, 420 620',
      '#475569',
      10,
    ) +
    `<path d="M240 250 C 260 200, 360 200, 380 250 L 360 330 H260 Z" fill="url(#metal)"/>`,
};

// A few sensors look nothing like a plain board: pick their own drawing by name.
const SPECIAL = [
  [/pir/, 'sensor-pir'],
  [/soil/, 'sensor-soil'],
  [/ds18b20|probe/, 'sensor-probe'],
  [/line|tcrt/, 'sensor-line'],
  [/dht22/, 'sensor-dht'],
  [/reed|mc38/, 'sensor-reed'],
];

function draw(kindIn, seed) {
  const kind =
    kindIn === 'sensor'
      ? (SPECIAL.find(([re]) => re.test(seed))?.[1] ?? kindIn)
      : kindIn;
  const r = seeded(seed);
  const body = MAKER_PARTS[kind]
    ? MAKER_PARTS[kind](seed)
    : (BOARDS[kind] ?? PARTS[kind] ?? BOARDS['board-uno'])(r);
  // Small parts are drawn a little larger, so every card reads at a glance.
  const zoom =
    {
      sensor: 1.35,
      driver: 1.2,
      'board-nano': 1.3,
      'board-pico': 1.3,
      'board-pi-zero': 1.2,
      sdcard: 1.2,
      components: 1.15,
    }[kind] ?? 1;
  const at =
    zoom === 1
      ? ''
      : ` transform="translate(400 400) scale(${zoom}) translate(-400 -400)"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" role="img">${DEFS}<g${at}><g filter="url(#shadow)">${body}</g></g></svg>\n`;
}

mkdirSync(path.join(ROOT, 'public/products'), { recursive: true });
mkdirSync(path.join(ROOT, 'public/bundles'), { recursive: true });
for (const p of catalog.products)
  writeFileSync(
    path.join(ROOT, 'public/products', `${p.slug}.svg`),
    draw(
      p.kind,
      p.kind === 'spool' ? `${p.slug}|${p.variants[0]?.title ?? ''}` : p.slug,
    ),
  );

// A bundle: its first three different parts, arranged like a flat-lay.
const kindOf = Object.fromEntries(
  catalog.products.flatMap((p) => p.variants.map((v) => [v.sku, p.kind])),
);
const PLACES = [
  [40, 40, 0.62],
  [330, 60, 0.5],
  [210, 330, 0.55],
];
for (const b of catalog.bundles) {
  const kinds = [...new Set(b.items.map((i) => kindOf[i.sku]))].slice(0, 3);
  const parts = kinds
    .map((kind, i) => {
      const inner = draw(kind, `${b.slug}-${i}`).replace(
        /<svg[^>]*>|<\/svg>|<defs>[\s\S]*?<\/defs>/g,
        '',
      );
      const [x, y, s] = PLACES[i];
      return `<g transform="translate(${x} ${y}) scale(${s})">${inner}</g>`;
    })
    .join('');
  writeFileSync(
    path.join(ROOT, 'public/bundles', `${b.slug}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" role="img">${DEFS}${parts}</svg>\n`,
  );
}
console.log(
  `Drew ${catalog.products.length} products and ${catalog.bundles.length} bundles.`,
);
