// Preview pictures: a look at the shop with real product pictures on your own
// computer, before you have the rights to use them. They come from the
// git-ignored `photos.preview.local.json` (product slug → picture address) and
// are only linked: the browser loads them from where they are. Nothing is
// downloaded, stored in Norbix or committed, and a production server
// (NODE_ENV=production) never shows them. Switch on with PREVIEW_PHOTOS=true.
// A licensed photo (Norbix Files, with its credit) always wins.

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { ProductPhoto } from '../src/domain/types.ts';
import { settings } from './config.ts';

export const PREVIEW_FILE = path.resolve('photos.preview.local.json');

interface Entry {
  image_url?: string | null;
  page?: string;
}

let read: { at: number; list: Map<string, ProductPhoto> } | null = null;

/** slug → preview picture; empty unless PREVIEW_PHOTOS=true on a dev server. */
export function previewPhotos(): Map<string, ProductPhoto> {
  if (!settings.previewPhotos || settings.production) return new Map();
  // Read again at most every 5 s, so an edited file shows on the next page view.
  if (read && Date.now() - read.at < 5000) return read.list;
  const list = new Map<string, ProductPhoto>();
  if (existsSync(PREVIEW_FILE)) {
    const json = JSON.parse(readFileSync(PREVIEW_FILE, 'utf8')) as {
      products?: Record<string, Entry>;
    };
    for (const [slug, e] of Object.entries(json.products ?? {})) {
      const url = e.image_url ?? '';
      if (!url.startsWith('https://')) continue;
      list.set(slug, {
        url,
        author: '',
        licence: '',
        licenceUrl: '',
        source: e.page?.startsWith('https://') ? e.page : url,
        preview: true,
      });
    }
  }
  read = { at: Date.now(), list };
  return list;
}
