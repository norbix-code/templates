// Mia's Clients page shows whether each client has joined (Invited,
// Registered, …). Reading that needs the right to list users, which would also
// show every other user's email, so no browser login gets it: this route reads
// the users with the server's key (role "Shoebox app server") for a signed-in
// caller, and answers only for the logins in Mia's clients list.
import { NextResponse } from 'next/server';
import { Norbix } from '@norbix.ai/ts';
import { portalSetup } from '../../lib/portalSetup';
import { serviceClient } from '../../lib/serverNorbix';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export interface ClientLogin {
  id: string;
  /** Invited, Registered, … as Norbix keeps it. */
  status: string | null;
}

/** The caller is a signed-in user of this project: their token reads their own login. */
async function signedIn(projectId: string, request: Request): Promise<boolean> {
  const token = request.headers
    .get('authorization')
    ?.replace(/^Bearer\s+/i, '');
  if (!token) return false;
  let userId: string | undefined;
  try {
    userId = (
      JSON.parse(
        Buffer.from(token.split('.')[1] ?? '', 'base64url').toString() || '{}',
      ) as { cm_auth_id?: string }
    ).cm_auth_id;
  } catch {
    return false;
  }
  if (!userId) return false;
  try {
    const caller = new Norbix({
      projectId,
      bearerToken: token,
      env: process.env.ENV || undefined,
    });
    await caller.api.membership.getUser({ id: userId });
    return true;
  } catch {
    return false;
  }
}

export async function GET(request: Request): Promise<Response> {
  const setup = portalSetup();
  if (!setup.projectId || !setup.apiKey) {
    return NextResponse.json({ error: 'Not set up.' }, { status: 503 });
  }
  if (!(await signedIn(setup.projectId, request))) {
    // 403, not 401: the app takes any 401 as "your session ended" and signs
    // out; a caller this route cannot check just gets no answer.
    return NextResponse.json({ error: 'Sign in first.' }, { status: 403 });
  }
  try {
    return NextResponse.json({
      logins: await clientLogins({
        projectId: setup.projectId,
        apiKey: setup.apiKey,
      }),
    });
  } catch {
    // The page then shows no joined state; it never breaks the Clients list.
    return NextResponse.json({ logins: [] });
  }
}

/** The state of each login Mia's clients list names, read with the server key. */
async function clientLogins(setup: {
  projectId: string;
  apiKey: string;
}): Promise<ClientLogin[]> {
  const norbix = serviceClient({
    projectId: setup.projectId,
    apiKey: setup.apiKey,
  });
  // Only the logins Mia's clients list names: never a stranger's account.
  const clients = await norbix.api.database.find({
    collectionName: 'office_clients',
    filter: JSON.stringify({ login: { $ne: null } }),
    pageSize: 200,
  });
  const wanted = new Set(
    (clients.list?.items ?? [])
      .map((c) => (c as { login?: string | null }).login)
      .filter((id): id is string => !!id),
  );
  if (wanted.size === 0) return [];
  const users = await norbix.api.membership.getUsers({ pageSize: 200 });
  return (users.list?.items ?? [])
    .filter((u) => wanted.has(u.id))
    .map((u) => ({ id: u.id, status: u.status ? String(u.status) : null }));
}
