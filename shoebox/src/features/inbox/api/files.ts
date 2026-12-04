// Files a client sends: the checks before sending, and the upload itself.
//
// An upload to Norbix Files takes four calls: ask for an upload link, send
// the bytes straight to the storage with that link (they never pass through
// this app's server), confirm the upload, and get the file's id.

import type { Norbix } from '@norbix.ai/ts';

/** The AI step reads files up to 10 MB. */
export const MAX_BYTES = 10 * 1024 * 1024;

const INVOICE_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
];
const STATEMENT_TYPES = [...INVOICE_TYPES, 'text/csv', 'text/plain'];

/** The file's type, from the browser or else from its name. */
export function contentTypeOf(file: File): string {
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'csv') return 'text/csv';
  if (ext === 'txt') return 'text/plain';
  if (file.type) return file.type;
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  return 'application/octet-stream';
}

function sizeProblem(file: File): string | null {
  if (file.size === 0) return 'This file is empty.';
  if (file.size > MAX_BYTES) {
    return `This file is ${(file.size / 1024 / 1024).toFixed(1)} MB. Files up to 10 MB can be sent.`;
  }
  return null;
}

/** Why an invoice file cannot be sent, in plain words; null when it can. */
export function invoiceFileProblem(file: File): string | null {
  if (!INVOICE_TYPES.includes(contentTypeOf(file))) {
    return 'Only PDF, JPG or PNG files can be read. Please send the invoice as one of these.';
  }
  return sizeProblem(file);
}

/** Why a bank statement file cannot be sent, in plain words; null when it can. */
export function statementFileProblem(file: File): string | null {
  if (!STATEMENT_TYPES.includes(contentTypeOf(file))) {
    return 'Send the statement as PDF, CSV (the export from your bank) or a photo.';
  }
  return sizeProblem(file);
}

/** SHA-256 of the file's bytes, as hex: the same file always gives the same value. */
export async function fingerprint(file: File): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    await file.arrayBuffer(),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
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
