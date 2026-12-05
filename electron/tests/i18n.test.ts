import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LT } from '../src/i18n.lt.ts';
import { translate } from '../src/i18n.ts';
import { localize } from '../server/messages.ts';

const SRC = path.resolve(import.meta.dirname, '../src');
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? files(path.join(dir, e.name))
      : /\.tsx?$/.test(e.name)
        ? [path.join(dir, e.name)]
        : [],
  );

describe('languages', () => {
  it('has Lithuanian for every text the pages show', () => {
    const keys = new Set<string>();
    for (const f of files(SRC)) {
      for (const m of readFileSync(f, 'utf8').matchAll(
        /(?<![\w.])t\(\s*'((?:[^'\\]|\\.)+)'/g,
      ))
        keys.add(m[1].replace(/\\'/g, "'"));
    }
    const missing = [...keys].filter(
      (k) => /[A-Za-z]{2}/.test(k) && !(k in LT),
    );
    expect(missing).toEqual([]);
  });

  it('fills in values and falls back to English', () => {
    expect(translate('lt', 'Only {n} left', { n: 3 })).toBe('Liko tik 3');
    expect(translate('en', 'Only {n} left', { n: 3 })).toBe('Only 3 left');
    expect(translate('lt', 'A text nobody translated')).toBe(
      'A text nobody translated',
    );
  });

  it('translates server messages, also those with a number in them', () => {
    expect(localize('Your cart is empty.', 'lt')).toBe(
      'Jūsų krepšelis tuščias.',
    );
    expect(
      localize('Only 2 × Pico 2 left. Please lower the quantity.', 'lt'),
    ).toBe('Liko tik 2 × Pico 2. Sumažinkite kiekį.');
    expect(localize('Your cart is empty.', 'en')).toBe('Your cart is empty.');
  });
});
