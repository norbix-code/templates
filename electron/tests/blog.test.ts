import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseBlocks } from '../src/components/Markdown.tsx';

const read = (f: string) =>
  JSON.parse(
    readFileSync(new URL(`../setup/seed/${f}`, import.meta.url), 'utf8'),
  );

describe('blog markdown', () => {
  it('reads headings, lists, code, call-outs and paragraphs', () => {
    const blocks = parseBlocks(
      '## Start\n\nOne line\nsame paragraph.\n\n- a\n- b\n\n1. one\n2. two\n\n```cpp\nint x = 1;\n```\n\n> Tip: hot',
    );
    expect(blocks.map((b) => b.kind)).toEqual([
      'h2',
      'p',
      'ul',
      'ol',
      'code',
      'note',
    ]);
    expect(blocks[1]).toEqual({ kind: 'p', text: 'One line same paragraph.' });
    expect(blocks[4]).toEqual({
      kind: 'code',
      lang: 'cpp',
      text: 'int x = 1;',
    });
  });
});

describe('blog posts', () => {
  const catalog = read('catalog.json');
  const posts = read('posts.json');
  const skus = new Set(
    catalog.products.flatMap((p: { variants: { sku: string }[] }) =>
      p.variants.map((v) => v.sku),
    ),
  );
  const products = new Set(
    catalog.products.map((p: { slug: string }) => p.slug),
  );
  const bundles = new Set(catalog.bundles.map((b: { slug: string }) => b.slug));
  const slugs = new Set(posts.map((p: { slug: string }) => p.slug));

  it('list only parts and bundles the shop sells', () => {
    for (const p of posts) {
      for (const sku of p.products)
        expect(skus, `${p.slug}: ${sku}`).toContain(sku);
      if (p.bundle)
        expect(bundles, `${p.slug}: ${p.bundle}`).toContain(p.bundle);
    }
  });

  it('link only to pages that exist, in both languages', () => {
    for (const p of posts)
      for (const lang of ['en', 'lt'])
        for (const [, kind, slug] of p[lang].body.matchAll(
          /\]\(\/(p|b|blog)\/([a-z0-9-]+)\)/g,
        ))
          expect(
            (kind === 'p' ? products : kind === 'b' ? bundles : slugs).has(
              slug,
            ),
            `${p.slug} (${lang}) → /${kind}/${slug}`,
          ).toBe(true);
  });
});
