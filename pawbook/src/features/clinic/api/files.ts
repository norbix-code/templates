// A pet's records (lab results, X-rays, certificates): the check before
// sending, and the upload itself.
//
// An upload to Norbix Files takes four calls: ask for an upload link, send
// the bytes straight to the storage with that link (they never pass through
// this app's server), confirm the upload, and get the file's id.

import type { Norbix } from '@norbix.ai/ts';

export const MAX_BYTES = 10 * 1024 * 1024;

/** The file's type, from the browser or else from its name. */
export function contentTypeOf(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  return 'application/octet-stream';
}

/** Why a file cannot be added, in plain words; null when it can. */
export function recordFileProblem(file: File): string | null {
  if (file.size === 0) return 'This file is empty.';
  if (file.size > MAX_BYTES) {
    return `This file is ${(file.size / 1024 / 1024).toFixed(1)} MB. Files up to 10 MB can be added.`;
  }
  return null;
}

function safeName(name: string): string {
  return (
    name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'file'
  );
}

/** Stores a file in Norbix Files under `folder/` and returns its id. */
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
