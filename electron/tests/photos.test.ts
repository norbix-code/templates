import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (f: string) =>
  JSON.parse(
    readFileSync(new URL(`../setup/seed/${f}`, import.meta.url), 'utf8'),
  );

interface Photo {
  image_url: string;
  source: string;
  author: string;
  licence: string;
  licence_url: string;
  terms_url?: string;
}

describe('product photos', () => {
  const photos: { brandHosts: string[]; products: Record<string, Photo> } =
    read('photos.json');
  const slugs = new Set(
    read('catalog.json').products.map((p: { slug: string }) => p.slug),
  );

  it('belong to products the shop sells and have their file', () => {
    for (const slug of Object.keys(photos.products)) {
      expect(slugs, slug).toContain(slug);
      expect(
        existsSync(
          new URL(`../setup/seed/photos/${slug}.jpg`, import.meta.url),
        ),
        slug,
      ).toBe(true);
    }
  });

  it('come only from Wikimedia Commons or a brand that allows it', () => {
    for (const [slug, p] of Object.entries(photos.products)) {
      const host = new URL(p.image_url).hostname;
      if (host === 'upload.wikimedia.org')
        expect(p.source, slug).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
      else {
        expect(photos.brandHosts, slug).toContain(host);
        expect(p.terms_url, slug).toMatch(/^https:\/\//);
      }
    }
  });

  it('carry a licence that allows a shop to use them, and a credit', () => {
    for (const [slug, p] of Object.entries(photos.products)) {
      expect(p.author, slug).toBeTruthy();
      expect(p.licence_url, slug).toMatch(/^https:\/\//);
      expect(p.licence, slug).not.toMatch(/\bNC\b|\bND\b|non-?commercial/i);
      expect(p.licence, slug).toMatch(
        /^(CC0|Public domain|CC BY(-SA)? [\d.]+|Brand image, used for genuine products)$/i,
      );
    }
  });
});
