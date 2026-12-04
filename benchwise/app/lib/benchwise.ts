// Server-side Benchwise helpers: the ids from .env and the two server-only
// calls the app needs (the careers form and the lead's matched candidates).
//
// Why a server for these two: a candidate never signs in, so the careers form
// cannot use a user's token; and Norbix policies grant a whole collection,
// so "a lead sees only the candidates matched to their own projects" is a
// rule the policies cannot express. Both run here, as the service user
// "Benchwise server" (API_KEY), one named route each — never a generic proxy.
import 'server-only';
import type { Norbix } from '@norbix.ai/ts';
import { readyPortalSetup } from './portalSetup';
import { serviceClient } from './serverNorbix';

export interface BenchwiseIds {
  filesIntegrationId: string | null;
  triageWorkflowId: string | null;
  hrRoleId: string | null;
  leadRoleId: string | null;
}

/** The ids the pages need (no secret: all ids). */
export function benchwiseIds(): BenchwiseIds {
  const get = (name: string) => process.env[name]?.trim() || null;
  return {
    filesIntegrationId: get('FILES_INTEGRATION_ID'),
    triageWorkflowId: get('TRIAGE_WORKFLOW_ID'),
    hrRoleId: get('HR_ROLE_ID'),
    leadRoleId: get('LEAD_ROLE_ID'),
  };
}

/** The service user's client, or null while .env is incomplete. */
export function server(): { norbix: Norbix; projectId: string } | null {
  const setup = readyPortalSetup();
  if (!setup) return null;
  return { norbix: serviceClient(setup), projectId: setup.projectId };
}

export function items<T>(res: unknown): T[] {
  return ((res as { list?: { items?: unknown[] } } | undefined)?.list?.items ??
    []) as T[];
}

/** Keeps only safe characters in a stored file name. */
export function safeFileName(name: string): string {
  return (
    name
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 120) || 'cv'
  );
}

/** Stores one file in Norbix Files and returns its id. */
export async function storeFile(
  norbix: Norbix,
  filesIntegrationId: string,
  path: string,
  file: File,
): Promise<string> {
  const contentType = file.type || 'application/octet-stream';
  const { url } = await norbix.api.files.requestUploadUrl({
    filesIntegrationId,
    path,
    contentType,
  });
  if (!url) throw new Error('The storage gave no upload link.');
  const put = await fetch(url, {
    method: 'PUT',
    body: Buffer.from(await file.arrayBuffer()),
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
