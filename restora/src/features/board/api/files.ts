// Card photos: the check before sending, and the upload itself.
//
// An upload to Norbix Files takes four calls: ask for an upload link, send
// the bytes straight to the storage with that link (they never pass through
// this app's server), confirm the upload, and get the file's id.

import type { Norbix } from '@norbix.ai/ts';

/** Photos up to 10 MB (the schema's limit). */
export const MAX_BYTES = 10 * 1024 * 1024;

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];

/** The file's type, from the browser or else from its name. */
export function contentTypeOf(file: Pick<File, 'name' | 'type'>): string {
  if (file.type) return file.type;
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'heic') return 'image/heic';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  return 'application/octet-stream';
}

/** Why a photo cannot be added, in plain words; null when it can. */
export function photoProblem(
  file: Pick<File, 'name' | 'type' | 'size'>,
): string | null {
  if (!PHOTO_TYPES.includes(contentTypeOf(file))) {
    return 'Only photos (JPG, PNG, WEBP or HEIC) can be added to a card.';
  }
  if (file.size === 0) return 'This photo is empty.';
  if (file.size > MAX_BYTES) {
    return `This photo is ${(file.size / 1024 / 1024).toFixed(1)} MB. Photos up to 10 MB can be added.`;
  }
  return null;
}

function safeName(name: string): string {
  return (
    name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'file'
  );
}

/** Stores a file in Norbix Files under `folder/` and returns its id (nbfl_…). */
export async function storeFile(
  norbix: Norbix,
  filesIntegrationId: string,
  folder: string,
  file: File,
): Promise<string> {
  const contentType = contentTypeOf(file);
  const path = `${folder}/${Date.now()}-${safeName(file.name)}`;

  const { url } = await norbix.api.files.requestUploadUrl({
    filesIntegrationId,
    path,
    contentType,
  });
  if (!url) throw new Error('The storage gave no upload link.');

  const put = await fetch(url, {
    method: 'PUT',
    body: file,
    headers: { 'Content-Type': contentType },
  });
  if (!put.ok) throw new Error(`The upload failed (${put.status}).`);

  await norbix.api.files.commitUpload({
    filesIntegrationId,
    path,
    contentType,
    sizeBytes: file.size,
    fileName: file.name,
  });
  const used = (await norbix.api.files.useFile({
    filesIntegrationId,
    path,
  })) as { id?: string };
  if (!used.id) throw new Error('The stored file has no id.');
  return used.id;
}
