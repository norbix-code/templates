import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseBlocks } from '../src/components/Markdown.tsx';

const read = (f: string) =>
  JSON.parse(
    readFileSync(new URL(`../setup/seed/${f}`, import.meta.url), 'utf8'),
  );

interface Part {
  sku: string;
  qty: number;
  alternatives?: string[];
}
interface Build {
  slug: string;
  creator: string;
  status: string;
  finished: string | null;
  parts: Part[];
  filaments?: string[];
  bundle?: string | null;
  posts?: string[];
  en: Record<string, string>;
  lt: Record<string, string>;
}

describe('makers and their builds', () => {
  const catalog = read('catalog.json');
  const posts = read('posts.json');
  const makers: { creators: { slug: string }[]; builds: Build[] } =
    read('makers.json');
  const skus = new Set(
    catalog.products.flatMap((p: { variants: { sku: string }[] }) =>
      p.variants.map((v) => v.sku),
    ),
  );
  const pages: Record<string, Set<string>> = {
    p: new Set(catalog.products.map((p: { slug: string }) => p.slug)),
    b: new Set(catalog.bundles.map((b: { slug: string }) => b.slug)),
    blog: new Set(posts.map((p: { slug: string }) => p.slug)),
    makers: new Set(makers.creators.map((c) => c.slug)),
    builds: new Set(makers.builds.map((b) => b.slug)),
  };

  it('belong to a creator and list only parts the shop sells', () => {
    for (const b of makers.builds) {
      expect(pages.makers, b.slug).toContain(b.creator);
      for (const part of b.parts) {
        expect(skus, `${b.slug}: ${part.sku}`).toContain(part.sku);
        expect(part.qty, `${b.slug}: ${part.sku}`).toBeGreaterThan(0);
        for (const alt of part.alternatives ?? [])
          expect(skus, `${b.slug}: ${alt}`).toContain(alt);
      }
      for (const sku of b.filaments ?? [])
        expect(skus, `${b.slug}: ${sku}`).toContain(sku);
      if (b.bundle) expect(pages.b, b.slug).toContain(b.bundle);
      for (const p of b.posts ?? []) expect(pages.blog, b.slug).toContain(p);
    }
  });

  it('have a dated build log in both languages', () => {
    for (const b of makers.builds)
      for (const lang of ['en', 'lt'] as const) {
        const dates = parseBlocks(b[lang].story)
          .filter((x) => x.kind === 'h2')
          .map((x) => (x as { text: string }).text.slice(0, 10));
        expect(dates.length, `${b.slug} (${lang})`).toBeGreaterThanOrEqual(3);
        expect(dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))).toBe(true);
        expect([...dates].sort(), `${b.slug} (${lang})`).toEqual(dates);
      }
    for (const b of makers.builds)
      expect(b.status === 'building', b.slug).toBe(!b.finished);
  });

  it('link only to pages that exist, in both languages', () => {
    for (const b of makers.builds)
      for (const lang of ['en', 'lt'] as const)
        for (const text of Object.values(b[lang]))
          for (const [, kind, slug] of text.matchAll(
            /\]\(\/(p|b|blog|makers|builds)\/([a-z0-9-]+)\)/g,
          ))
            expect(
              pages[kind].has(slug),
              `${b.slug} (${lang}) → /${kind}/${slug}`,
            ).toBe(true);
  });

  it('come with their files: licence, pin table, and code where there is a board', () => {
    const dir = (slug: string) =>
      new URL(`../setup/seed/designs/${slug}/`, import.meta.url);
    for (const b of makers.builds) {
      expect(existsSync(dir(b.slug)), b.slug).toBe(true);
      const files = readdirSync(dir(b.slug));
      expect(files, b.slug).toContain('LICENSE.txt');
      expect(files, b.slug).toContain('pins.md');
      for (const f of files)
        expect(f, b.slug).toMatch(/^[A-Za-z0-9][A-Za-z0-9.-]*$/);
      for (const lang of ['en', 'lt'] as const)
        expect(b[lang].files_note, `${b.slug} (${lang})`).toBeTruthy();
      for (const f of files.filter((x) => /\.(ino|py)$/.test(x))) {
        const code = readFileSync(new URL(f, dir(b.slug)), 'utf8');
        expect(code, `${b.slug}/${f}`).toContain('Not tested on hardware');
        expect(code, `${b.slug}/${f}`).not.toMatch(/https:\/\//);
      }
    }
  });
});
