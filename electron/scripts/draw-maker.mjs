// Studio renders for the maker aisles (3D printing, soldering, solder kits,
// modules), in the same 800 × 800 frame, light and shadow as
// draw-products.mjs. Drawn here, no photos and no logos. Every function gets
// the picture's seed text, so a filament spool takes its variant's colour.

const rect = (x, y, w, h, fill, r = 0, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const circle = (cx, cy, r, fill, extra = '') =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;
const path = (d, fill, extra = '') =>
  `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, c, w = 6) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** The colour a variant title or slug names (filament, LEDs). */
export function colourOf(text = '') {
  const t = text.toLowerCase();
  const table = [
    [/charcoal|jet black|black/, '#1f2937'],
    [/ivory/, '#f4efe1'],
    [/white/, '#f8fafc'],
    [/grey|gray/, '#9ca3af'],
    [/red/, '#dc2626'],
    [/orange/, '#f97316'],
    [/green/, '#3f7d4e'],
    [/transparent|clear/, '#cfe8f3'],
  ];
  return table.find(([re]) => re.test(t))?.[1] ?? '#2563eb';
}

function printer({ boxed }) {
  if (boxed)
    return (
      rect(180, 150, 440, 500, 'url(#black)', 26) +
      rect(215, 205, 370, 360, '#0b1220', 14) +
      rect(215, 205, 370, 360, '#93c5fd', 14, 'opacity=".12"') +
      rect(250, 470, 300, 22, 'url(#metal)', 4) +
      rect(330, 300, 140, 46, 'url(#metal)', 8) +
      rect(388, 346, 24, 30, '#f97316', 4) +
      line('M250 323 H550', '#94a3b8', 6) +
      rect(290, 425, 220, 45, '#2563eb', 6, 'opacity=".8"') +
      rect(470, 590, 110, 34, '#0f172a', 8) +
      rect(482, 598, 86, 18, '#38bdf8', 4, 'opacity=".7"') +
      rect(180, 150, 440, 500, 'url(#sheen)', 26)
    );
  return (
    rect(170, 560, 460, 70, 'url(#white)', 18) +
    rect(210, 500, 320, 56, 'url(#black)', 8) +
    rect(225, 512, 290, 32, '#334155', 4) +
    rect(560, 180, 34, 390, 'url(#white)', 10) +
    rect(250, 230, 330, 30, 'url(#white)', 10) +
    rect(330, 255, 74, 92, 'url(#white)', 12) +
    rect(358, 347, 18, 26, 'url(#metal)', 3) +
    rect(300, 440, 120, 60, '#f97316', 8, 'opacity=".9"') +
    rect(590, 590, 30, 30, '#0f172a', 6) +
    line('M594 220 C 680 200, 680 120, 600 110', '#94a3b8', 4) +
    rect(170, 560, 460, 70, 'url(#sheen)', 18)
  );
}

function spool(seed) {
  const c = colourOf(seed.split('|')[1] ?? seed);
  const rings = Array.from(
    { length: 9 },
    (_, i) =>
      `<circle cx="400" cy="400" r="${150 + i * 9}" fill="none" stroke="#000" stroke-opacity=".08" stroke-width="2"/>`,
  ).join('');
  return (
    circle(400, 400, 260, 'url(#black)') +
    circle(400, 400, 238, c) +
    rings +
    circle(400, 400, 238, 'url(#sheen)') +
    circle(400, 400, 140, '#111827') +
    circle(400, 400, 120, 'url(#white)') +
    Array.from({ length: 4 }, (_, i) => {
      const a = (i * Math.PI) / 2 + 0.4;
      return circle(
        400 + Math.cos(a) * 82,
        400 + Math.sin(a) * 82,
        18,
        '#cbd5e1',
      );
    }).join('') +
    circle(400, 400, 40, '#475569') +
    circle(400, 400, 26, '#e2e8f0') +
    rect(560, 240, 90, 120, 'url(#white)', 10, 'transform="rotate(18 605 300)"')
  );
}

const PARTS = {
  'printer-bed': () => printer({ boxed: false }),
  'printer-box': () => printer({ boxed: true }),
  spool,
  dryer: () =>
    rect(200, 230, 400, 370, 'url(#white)', 40) +
    circle(400, 410, 140, '#cbd5e1') +
    circle(400, 410, 128, '#2563eb', 'opacity=".75"') +
    circle(400, 410, 50, '#e2e8f0') +
    rect(250, 255, 300, 40, '#0f172a', 10) +
    rect(270, 263, 80, 24, '#38bdf8', 4, 'opacity=".8"') +
    circle(500, 275, 12, '#f97316') +
    rect(200, 230, 400, 370, 'url(#sheen)', 40),
  inserts: (seed) => {
    const out = [];
    const r = mulberry(seed);
    for (let i = 0; i < 18; i++) {
      const x = 210 + (i % 6) * 72 + r() * 18;
      const y = 250 + Math.floor(i / 6) * 110 + r() * 18;
      out.push(
        rect(x, y, 46, 64, 'url(#gold)', 6) +
          line(
            `M${x + 4} ${y + 16} H${x + 42} M${x + 4} ${y + 32} H${x + 42} M${x + 4} ${y + 48} H${x + 42}`,
            '#a16207',
            3,
          ) +
          circle(x + 23, y + 8, 9, '#713f12', 'opacity=".55"'),
      );
    }
    return out.join('');
  },
  screws: () =>
    rect(160, 210, 480, 380, 'url(#white)', 22) +
    Array.from({ length: 12 }, (_, i) => {
      const x = 185 + (i % 4) * 115;
      const y = 235 + Math.floor(i / 4) * 120;
      const inside =
        i % 3 === 0
          ? Array.from(
              { length: 4 },
              (_, k) =>
                circle(
                  x + 30 + (k % 2) * 40,
                  y + 30 + Math.floor(k / 2) * 40,
                  13,
                  'url(#metal)',
                ) +
                `<path d="M${x + 22 + (k % 2) * 40} ${y + 30 + Math.floor(k / 2) * 40} h16" stroke="#64748b" stroke-width="3"/>`,
            ).join('')
          : Array.from(
              { length: 3 },
              (_, k) =>
                rect(x + 18, y + 18 + k * 26, 70, 10, 'url(#metal)', 4) +
                rect(x + 12, y + 14 + k * 26, 14, 18, '#94a3b8', 3),
            ).join('');
      return (
        rect(
          x,
          y,
          105,
          108,
          '#f1f5f9',
          10,
          'stroke="#cbd5e1" stroke-width="2"',
        ) + inside
      );
    }).join(''),
  magnets: () =>
    Array.from({ length: 10 }, (_, i) => {
      const x = 400 + (i - 4.5) * 34;
      return rect(
        x - 4,
        250 + Math.abs(i - 4.5) * 6,
        32,
        300,
        'url(#metal)',
        14,
      );
    }).join('') +
    circle(560, 560, 60, 'url(#metal)') +
    circle(560, 560, 44, '#e2e8f0') +
    circle(250, 580, 48, 'url(#metal)') +
    circle(250, 580, 34, '#e2e8f0'),
  plate: () =>
    path('M150 250 L620 210 L660 560 L190 600 Z', '#1f2937') +
    path('M170 262 L605 225 L642 548 L205 585 Z', '#b45309') +
    path('M170 262 L605 225 L642 548 L205 585 Z', 'url(#sheen)') +
    Array.from({ length: 120 }, (_, i) =>
      circle(
        200 + (i % 15) * 28 + (Math.floor(i / 15) % 2) * 12,
        280 + Math.floor(i / 15) * 36,
        3,
        '#000',
        'opacity=".12"',
      ),
    ).join(''),
  iron: () =>
    rect(150, 360, 400, 84, 'url(#black)', 42) +
    rect(180, 378, 60, 48, '#0f172a', 10) +
    rect(192, 388, 36, 28, '#38bdf8', 4, 'opacity=".75"') +
    rect(300, 380, 120, 44, '#334155', 20) +
    rect(550, 380, 120, 44, 'url(#metal)', 18) +
    path('M670 388 L760 402 L670 416 Z', '#94a3b8') +
    rect(110, 378, 50, 48, '#475569', 12) +
    rect(150, 360, 400, 84, 'url(#sheen)', 42),
  station: () =>
    rect(150, 300, 290, 240, 'url(#black)', 20) +
    rect(185, 335, 220, 90, '#0f172a', 8) +
    `<text x="295" y="400" font-family="ui-monospace,monospace" font-size="52" font-weight="700" fill="#f97316" text-anchor="middle">330°</text>` +
    circle(250, 480, 26, 'url(#metal)') +
    circle(350, 480, 16, '#f97316') +
    line('M440 470 C 520 470, 520 560, 600 540', '#111827', 12) +
    rect(
      520,
      470,
      200,
      50,
      'url(#black)',
      25,
      'transform="rotate(-30 620 495)"',
    ) +
    rect(
      560,
      268,
      160,
      30,
      'url(#metal)',
      10,
      'transform="rotate(-30 640 283)"',
    ) +
    rect(150, 300, 290, 240, 'url(#sheen)', 20),
  solder: () =>
    circle(400, 410, 210, '#e2e8f0') +
    Array.from(
      { length: 14 },
      (_, i) =>
        `<circle cx="400" cy="410" r="${100 + i * 8}" fill="none" stroke="url(#metal)" stroke-width="7"/>`,
    ).join('') +
    circle(400, 410, 92, '#2563eb') +
    circle(400, 410, 40, '#e2e8f0') +
    line('M560 290 C 640 230, 680 200, 720 140', '#cbd5e1', 7),
  flux: () =>
    rect(220, 360, 380, 74, 'url(#white)', 18) +
    rect(240, 372, 220, 50, '#fde68a', 10, 'opacity=".9"') +
    rect(600, 382, 110, 30, '#e2e8f0', 6) +
    path('M710 386 L770 397 L710 408 Z', '#cbd5e1') +
    rect(120, 376, 100, 42, '#475569', 8) +
    rect(220, 360, 380, 74, 'url(#sheen)', 18),
  mat: () =>
    rect(150, 200, 500, 400, '#0f766e', 26) +
    rect(180, 230, 200, 150, '#115e59', 14) +
    Array.from({ length: 12 }, (_, i) =>
      circle(430 + (i % 4) * 50, 260 + Math.floor(i / 4) * 50, 18, '#134e4a'),
    ).join('') +
    rect(180, 410, 440, 160, '#115e59', 14) +
    line('M200 440 H600 M200 480 H600 M200 520 H600', '#14b8a6', 2) +
    rect(150, 200, 500, 400, 'url(#sheen)', 26),
  fan: () =>
    rect(230, 200, 340, 400, 'url(#black)', 30) +
    circle(400, 380, 140, '#0f172a') +
    Array.from({ length: 7 }, (_, i) =>
      path(
        'M400 380 C 430 300, 480 270, 520 300 C 480 320, 440 350, 400 380 Z',
        '#334155',
        `transform="rotate(${i * 51.4} 400 380)"`,
      ),
    ).join('') +
    circle(400, 380, 34, '#475569') +
    rect(250, 545, 300, 30, '#111827', 8) +
    circle(520, 560, 9, '#22c55e') +
    rect(230, 200, 340, 400, 'url(#sheen)', 30),
  'kit-pcb': (seed) => {
    const r = mulberry(seed);
    const colour = [
      '#15803d',
      '#1d4ed8',
      '#b91c1c',
      '#0f172a',
      '#7c3aed',
      '#0e7490',
    ][[...String(seed)].reduce((n, c) => n + c.charCodeAt(0), 0) % 6];
    const parts = [];
    for (let i = 0; i < 22; i++) {
      const x = 260 + r() * 260;
      const y = 260 + r() * 230;
      const k = Math.floor(r() * 4);
      parts.push(
        k === 0
          ? rect(x, y, 34, 12, ['#d6b38a', '#c9a27a'][i % 2], 6) +
              line(
                `M${x + 8} ${y} v12 M${x + 16} ${y} v12 M${x + 24} ${y} v12`,
                ['#b91c1c', '#111827', '#ca8a04'][i % 3],
                3,
              )
          : k === 1
            ? circle(
                x,
                y,
                13,
                ['#ef4444', '#facc15', '#22c55e', '#60a5fa'][i % 4],
                'opacity=".9"',
              )
            : k === 2
              ? circle(x, y, 18, '#1e3a8a') +
                rect(x - 18, y - 4, 10, 8, '#cbd5e1', 2)
              : rect(x, y, 40, 22, '#111827', 3),
      );
    }
    return (
      rect(200, 200, 400, 400, colour, 24) +
      rect(200, 200, 400, 400, 'url(#sheen)', 24) +
      line(
        'M230 240 H420 V300 M560 560 H460 V500 M230 560 H330',
        '#ffffff',
        2,
      ).replace('stroke-width', 'stroke-opacity=".25" stroke-width') +
      parts.join('') +
      circle(235, 235, 10, '#e2e8f0') +
      circle(565, 235, 10, '#e2e8f0') +
      circle(235, 565, 10, '#e2e8f0') +
      circle(565, 565, 10, '#e2e8f0') +
      // the loose parts bag next to it
      rect(
        560,
        540,
        160,
        150,
        '#e0f2fe',
        18,
        'opacity=".85" transform="rotate(12 640 615)"',
      )
    );
  },
  display: (seed) => {
    const epaper = /paper/.test(seed);
    return (
      rect(230, 260, 340, 280, epaper ? '#111827' : '#1d4ed8', 16) +
      rect(258, 290, 284, 190, epaper ? '#e5e7eb' : '#020617', 6) +
      (epaper
        ? `<text x="400" y="400" font-family="system-ui,sans-serif" font-size="64" font-weight="700" fill="#111827" text-anchor="middle">21.4°</text>` +
          `<text x="400" y="450" font-family="system-ui,sans-serif" font-size="28" fill="#374151" text-anchor="middle">58 %</text>`
        : `<text x="400" y="380" font-family="ui-monospace,monospace" font-size="40" fill="#7dd3fc" text-anchor="middle">72.5 °C</text>` +
          line(
            'M290 430 L330 410 L370 420 L410 380 L450 395 L500 360',
            '#7dd3fc',
            4,
          )) +
      Array.from({ length: 4 }, (_, i) =>
        circle(325 + i * 50, 512, 10, '#ca8a04'),
      ).join('') +
      rect(230, 260, 340, 280, 'url(#sheen)', 16)
    );
  },
  strip: () =>
    path(
      'M120 520 C 260 380, 420 640, 680 300',
      'none',
      'stroke="#f8fafc" stroke-width="74" stroke-linecap="round"',
    ) +
    path(
      'M120 520 C 260 380, 420 640, 680 300',
      'none',
      'stroke="#e2e8f0" stroke-width="56" stroke-linecap="round"',
    ) +
    Array.from({ length: 11 }, (_, i) => {
      const tt = i / 10;
      const x =
        (1 - tt) ** 3 * 120 +
        3 * (1 - tt) ** 2 * tt * 260 +
        3 * (1 - tt) * tt ** 2 * 420 +
        tt ** 3 * 680;
      const y =
        (1 - tt) ** 3 * 520 +
        3 * (1 - tt) ** 2 * tt * 380 +
        3 * (1 - tt) * tt ** 2 * 640 +
        tt ** 3 * 300;
      const c = [
        '#ef4444',
        '#f97316',
        '#facc15',
        '#22c55e',
        '#06b6d4',
        '#3b82f6',
        '#8b5cf6',
      ][i % 7];
      return rect(x - 16, y - 16, 32, 32, '#f1f5f9', 4) + circle(x, y, 11, c);
    }).join(''),
  module: () =>
    rect(230, 260, 340, 280, '#1d4ed8', 16) +
    rect(290, 300, 160, 130, '#111827', 10) +
    rect(305, 315, 130, 100, 'url(#black)', 8) +
    rect(470, 300, 70, 120, '#16a34a', 8) +
    Array.from({ length: 3 }, (_, i) =>
      circle(505, 330 + i * 32, 11, 'url(#metal)'),
    ).join('') +
    Array.from({ length: 3 }, (_, i) =>
      rect(270 + i * 30, 480, 18, 34, 'url(#gold)', 3),
    ).join('') +
    circle(430, 490, 9, '#ef4444') +
    rect(230, 260, 340, 280, 'url(#sheen)', 16),
  pump: () =>
    rect(300, 300, 200, 220, 'url(#black)', 40) +
    rect(330, 260, 60, 60, 'url(#black)', 12) +
    line('M360 262 C 360 160, 520 130, 640 190', '#cbd5e1', 22) +
    line('M360 262 C 360 160, 520 130, 640 190', '#e0f2fe', 12) +
    line('M330 520 C 300 600, 220 610, 180 580', '#ef4444', 6) +
    line('M360 520 C 340 620, 260 640, 210 620', '#111827', 6) +
    rect(300, 300, 200, 220, 'url(#sheen)', 40),
  valve: () =>
    rect(200, 420, 400, 120, 'url(#gold)', 20) +
    rect(160, 435, 60, 90, 'url(#gold)', 8) +
    rect(580, 435, 60, 90, 'url(#gold)', 8) +
    rect(310, 240, 180, 190, 'url(#black)', 18) +
    rect(330, 260, 140, 50, '#1f2937', 8) +
    rect(345, 210, 24, 40, 'url(#metal)', 4) +
    rect(430, 210, 24, 40, 'url(#metal)', 4) +
    rect(200, 420, 400, 120, 'url(#sheen)', 20),
  'sensor-reed': () =>
    rect(200, 330, 200, 90, 'url(#white)', 14) +
    rect(440, 330, 160, 90, 'url(#white)', 14) +
    rect(215, 350, 170, 50, '#e2e8f0', 8) +
    line('M210 375 C 120 375, 120 520, 200 560', '#cbd5e1', 8) +
    line('M210 390 C 140 400, 150 540, 230 580', '#94a3b8', 8),
};

function mulberry(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const MAKER_PARTS = PARTS;
