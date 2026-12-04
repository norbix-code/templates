// The slides a speaker sends with a proposal: the check before sending, and
// the upload itself.
//
// An upload to Norbix Files takes four calls: ask for an upload link, send
// the bytes straight to the storage with that link (they never pass through
// this app's server), confirm the upload, and get the file's id.

import type { Norbix } from '@norbix.ai/ts';

/** Slides up to 25 MB. */
export const MAX_BYTES = 25 * 1024 * 1024;

const SLIDE_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.apple.keynote',
];

/** The file's type, from its name first (browsers often leave .key empty). */
export function contentTypeOf(file: File): string {
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'pptx') return SLIDE_TYPES[1];
  if (ext === 'key') return SLIDE_TYPES[2];
  return file.type || 'application/octet-stream';
}

/** Why a slides file cannot be sent, in plain words; null when it can. */
export function slidesProblem(file: File): string | null {
  if (!SLIDE_TYPES.includes(contentTypeOf(file))) {
    return 'Send the slides as PDF, PowerPoint (.pptx) or Keynote (.key).';
  }
  if (file.size === 0) return 'This file is empty.';
  if (file.size > MAX_BYTES) {
    return `This file is ${(file.size / 1024 / 1024).toFixed(1)} MB. Slides up to 25 MB can be sent.`;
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
