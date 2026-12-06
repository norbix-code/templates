import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error: a plain .mjs script without types
import { PARTS, stl } from '../scripts/designs.mjs';

type V = [number, number, number];
type Tri = [V, V, V];
const parts = PARTS as Record<string, Record<string, Tri[]>>;
const key = (v: V) => v.map((x) => x.toFixed(4)).join(',');

/** Every directed edge must meet its reverse exactly once: a closed, consistently wound mesh. */
function openEdges(tris: Tri[]) {
  const edges = new Map<string, number>();
  for (const t of tris)
    for (let i = 0; i < 3; i++) {
      const e = `${key(t[i])}>${key(t[(i + 1) % 3])}`;
      edges.set(e, (edges.get(e) ?? 0) + 1);
    }
  let bad = 0;
  for (const [e, n] of edges) {
    const [a, b] = e.split('>');
    if (n !== 1 || edges.get(`${b}>${a}`) !== 1) bad++;
  }
  return bad;
}

/** Signed volume (mm³): positive when the triangles face outwards. */
const volume = (tris: Tri[]) =>
  tris.reduce(
    (s, [a, b, c]) =>
      s +
      (a[0] * (b[1] * c[2] - b[2] * c[1]) -
        a[1] * (b[0] * c[2] - b[2] * c[0]) +
        a[2] * (b[0] * c[1] - b[1] * c[0])) /
        6,
    0,
  );

const box = (tris: Tri[]) => {
  const all = tris.flat();
  return [0, 1, 2].map(
    (i) =>
      Math.max(...all.map((v) => v[i])) - Math.min(...all.map((v) => v[i])),
  );
};

describe('print files', () => {
  const all = Object.entries(parts).flatMap(([build, files]) =>
    Object.entries(files).map(([file, tris]) => ({ build, file, tris })),
  );

  it('are closed meshes with their faces outwards', () => {
    for (const { build, file, tris } of all) {
      expect(openEdges(tris), `${build}/${file}`).toBe(0);
      expect(volume(tris), `${build}/${file}`).toBeGreaterThan(0);
    }
  });

  it('have the sizes the build pages say', () => {
    const size = (b: string, f: string) =>
      box(parts[b][f]).map((x) => Math.round(x * 10) / 10);
    expect(size('lighthouse-night-light', 'base.stl')).toEqual([96, 96, 20]);
    expect(size('lighthouse-night-light', 'tower-ring-1.stl')).toEqual([
      80, 80, 50,
    ]);
    expect(size('led-dice-game-night', 'dice-tray-hexagon.stl')).toEqual([
      150, 129.9, 25,
    ]);
    expect(
      size('e-paper-weather-desk-clock', 'front-shell-with-window.stl'),
    ).toEqual([60, 46, 10]);
    expect(size('balcony-tomato-station', 'electronics-tray.stl')).toEqual([
      110, 75, 30,
    ]);
  });

  it('are the files in setup/seed/designs (run npm run designs)', () => {
    for (const { build, file, tris } of all) {
      const disk = readFileSync(
        new URL(`../setup/seed/designs/${build}/${file}`, import.meta.url),
      );
      expect(
        disk.equals(stl(tris, `${build}/${file}`)),
        `${build}/${file}`,
      ).toBe(true);
    }
  });
});
