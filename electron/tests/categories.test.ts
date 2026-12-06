import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PILLARS, pillarsOnSale } from '../src/domain/pillars.ts';

const def = JSON.parse(
  readFileSync(
    new URL('../setup/norbix/taxonomies/categories.json', import.meta.url),
    'utf8',
  ),
);

describe('category switch (On sale)', () => {
  it('is a term field every category sets, on by default', () => {
    expect(def.termFields.properties.active.type).toBe('boolean');
    expect(def.termForm.tabs[0].containers[0].cells[0].element.fieldId).toBe(
      'active',
    );
    for (const t of def.terms) expect(typeof t.active, t.slug).toBe('boolean');
  });

  it('hides a path only when all its categories are off', () => {
    const all = def.terms.map((t: { slug: string }) => ({ slug: t.slug }));
    expect(pillarsOnSale(all)).toHaveLength(PILLARS.length);
    const print = PILLARS.find((p) => p.id === 'print')!;
    const noPrint = all.filter(
      (c: { slug: string }) => !(print.categories as string[]).includes(c.slug),
    );
    expect(pillarsOnSale(noPrint).map((p) => p.id)).not.toContain('print');
    const noPrinters = all.filter(
      (c: { slug: string }) => c.slug !== '3d-printers',
    );
    expect(pillarsOnSale(noPrinters).map((p) => p.id)).toContain('print');
  });
});
