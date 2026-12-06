// Print files for the makers' builds: `npm run designs` writes binary STL
// files into setup/seed/designs/<build>/. Only simple parts are made here,
// shapes that are honest as plain geometry: trays, cups, tubes, cones and a
// case with a window. Every mesh is closed (each edge shared by exactly two
// triangles); tests/designs.test.ts checks that and the sizes.
// Sizes are millimetres. The code and pin tables next to them are written by
// hand; this script never touches them.

import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'setup/seed/designs');

// ── outlines (counter-clockwise, seen from above) ───────────────────────────

/** A rectangle centred on 0,0. */
export const rect = (w, d) => [
  [-w / 2, -d / 2],
  [w / 2, -d / 2],
  [w / 2, d / 2],
  [-w / 2, d / 2],
];

/** A regular polygon of `n` corners on a circle of radius `r`. */
export const ngon = (n, r, turn = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = turn + (2 * Math.PI * i) / n;
    return [r * Math.cos(a), r * Math.sin(a)];
  });

export const circle = (r) => ngon(96, r);

// ── meshes ──────────────────────────────────────────────────────────────────

const at = (outline, z) => outline.map(([x, y]) => [x, y, z]);

/** Triangles of a band between two rings of the same length; `out` faces away from the axis. */
function band(lower, upper, out) {
  const tris = [];
  for (let i = 0; i < lower.length; i++) {
    const j = (i + 1) % lower.length;
    if (out)
      tris.push([lower[i], lower[j], upper[j]], [lower[i], upper[j], upper[i]]);
    else
      tris.push([lower[i], upper[j], lower[j]], [lower[i], upper[i], upper[j]]);
  }
  return tris;
}

/** A flat ring between an outer and an inner loop of the same length, facing up or down. */
function ring(outer, inner, up) {
  const tris = [];
  for (let i = 0; i < outer.length; i++) {
    const j = (i + 1) % outer.length;
    if (up)
      tris.push([outer[i], outer[j], inner[j]], [outer[i], inner[j], inner[i]]);
    else
      tris.push([outer[i], inner[j], outer[j]], [outer[i], inner[i], inner[j]]);
  }
  return tris;
}

/** A convex face (fan), facing up or down. */
function face(loop, up) {
  const tris = [];
  for (let i = 1; i < loop.length - 1; i++)
    tris.push(
      up ? [loop[0], loop[i], loop[i + 1]] : [loop[0], loop[i + 1], loop[i]],
    );
  return tris;
}

/**
 * An open-top cup: walls of `wall` around `outline`, a floor of `floor`.
 * `outline` must be convex; the inside is the outline moved in by `wall`
 * (exact for rectangles, close enough for polygons with many corners).
 */
export function cup(outline, inset, height, floor) {
  const o0 = at(outline, 0);
  const o1 = at(outline, height);
  const i1 = at(inset, height);
  const i0 = at(inset, floor);
  return [
    ...face(o0, false),
    ...band(o0, o1, true),
    ...ring(o1, i1, true),
    ...band(i0, i1, false),
    ...face(i0, true),
  ];
}

/** A tube open at both ends; bottom and top outlines may differ (a taper). */
export function tube(outBottom, inBottom, outTop, inTop, height) {
  const ob = at(outBottom, 0);
  const ib = at(inBottom, 0);
  const ot = at(outTop, height);
  const it = at(inTop, height);
  return [
    ...ring(ob, ib, false),
    ...band(ob, ot, true),
    ...ring(ot, it, true),
    ...band(ib, it, false),
  ];
}

/** A solid frustum (a cone when `top` is tiny). */
export function frustum(bottom, top, height) {
  const b = at(bottom, 0);
  const t = at(top, height);
  return [...face(b, false), ...band(b, t, true), ...face(t, true)];
}

/**
 * A case half with a window in its face: the face lies on the build plate
 * (z = 0, `front` thick), the walls rise to `height`. All three outlines are
 * rectangles centred on 0,0 (corner for corner, so the rings are clean).
 */
export function windowShell(outline, inset, window, height, front) {
  const o0 = at(outline, 0);
  const o1 = at(outline, height);
  const i1 = at(inset, height);
  const i0 = at(inset, front);
  const w0 = at(window, 0);
  const w1 = at(window, front);
  return [
    ...ring(o0, w0, false),
    ...band(o0, o1, true),
    ...ring(o1, i1, true),
    ...band(i0, i1, false),
    ...ring(i0, w1, true),
    ...band(w0, w1, false),
  ];
}

// ── binary STL ──────────────────────────────────────────────────────────────

export function stl(tris, name) {
  const buf = Buffer.alloc(84 + tris.length * 50);
  buf.write(`Electron maker build: ${name}`.slice(0, 80), 0, 'ascii');
  buf.writeUInt32LE(tris.length, 80);
  let o = 84;
  for (const [a, b, c] of tris) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];
    const len = Math.hypot(...n) || 1;
    for (const x of [...n.map((x) => x / len), ...a, ...b, ...c]) {
      buf.writeFloatLE(x, o);
      o += 4;
    }
    buf.writeUInt16LE(0, o);
    o += 2;
  }
  return buf;
}

// ── the parts ───────────────────────────────────────────────────────────────

const around = (r, wall) => [circle(r), circle(r - wall)];

/** build slug → file name → triangles. Sizes are said again in makers.json. */
export const PARTS = {
  'lighthouse-night-light': {
    // A 20 cm light: base 20 + three rings of 50 + lantern 30 + roof 22 (they
    // overlap a little where they stack). Rings taper 80 → 56 mm across.
    'base.stl': cup(circle(48), circle(45.6), 20, 2.4),
    'tower-ring-1.stl': tube(...around(40, 1.6), ...around(36, 1.6), 50),
    'tower-ring-2.stl': tube(...around(36, 1.6), ...around(32, 1.6), 50),
    'tower-ring-3.stl': tube(...around(32, 1.6), ...around(28, 1.6), 50),
    'lantern-room.stl': tube(...around(28, 1.2), ...around(28, 1.2), 30),
    'roof-cap.stl': frustum(circle(31), circle(3), 22),
  },
  'led-dice-game-night': {
    // A hexagon tray, 150 mm across the corners, 25 mm high.
    'dice-tray-hexagon.stl': cup(
      ngon(6, 75),
      ngon(6, 75 - 2.4 / Math.cos(Math.PI / 6)),
      25,
      2,
    ),
  },
  'e-paper-weather-desk-clock': {
    // Two halves that meet rim to rim: inside 56 × 42 mm, 14 mm deep in all.
    // The window is 28 × 28 mm, in the middle: measure your module first.
    'front-shell-with-window.stl': windowShell(
      rect(60, 46),
      rect(56, 42),
      rect(28, 28),
      10,
      2,
    ),
    'back-cover.stl': cup(rect(60, 46), rect(56, 42), 8, 2),
  },
  'balcony-tomato-station': {
    // A cap over the top 30 mm of a capacitive soil sensor (23 mm wide):
    // inside 25 × 10 mm. Print three. Seal the cable exit with silicone.
    'soil-sensor-cap.stl': cup(rect(29.2, 14.2), rect(25, 10), 32, 2.1),
    // A plain tray for the electronics: inside 105.2 × 70.2 × 27.6 mm.
    'electronics-tray.stl': cup(rect(110, 75), rect(105.2, 70.2), 30, 2.4),
  },
};

/** The same licence as the template, in every build folder. */
export const LICENCE = `MIT License

Copyright (c) 2026 the Electron template authors

These print files, the code and the pin tables come with the Electron demo
shop. The maker who "shared" them is fictional. The code was not tested on
hardware and the print files are simple shapes: check pins, values and sizes
before you print, wire or power anything.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const build of readdirSync(OUT))
    writeFileSync(path.join(OUT, build, 'LICENSE.txt'), LICENCE);
  for (const [build, parts] of Object.entries(PARTS)) {
    mkdirSync(path.join(OUT, build), { recursive: true });
    for (const [file, tris] of Object.entries(parts)) {
      writeFileSync(path.join(OUT, build, file), stl(tris, `${build}/${file}`));
      console.log(`  ${build}/${file}: ${tris.length} triangles`);
    }
  }
}
