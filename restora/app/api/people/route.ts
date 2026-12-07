// The mechanics a card can be given to, for a signed-in caller. Read with the
// server's key (the service user "Restora web app" has the role "Restora app
// server"), so no browser login needs the right to list users: that right
// would show every user's email, the live demo's visitors included. It answers
// only for the people with the role Mechanic (MECHANIC_ROLE_ID), with their
// display names, never their emails.
import { NextResponse } from 'next/server';
import { Norbix } from '@norbix.ai/ts';
import { portalSetup } from '../../lib/portalSetup';
import { NORBIX_ENV, serviceClient } from '../../lib/serverNorbix';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The caller is a signed-in user of this project: their token reads their own login. */
async function signedIn(projectId: string, request: Request): Promise<boolean> {
  const token = request.headers
    .get('authorization')
    ?.replace(/^Bearer\s+/i, '');
  if (!token) return false;
  let payload: { cm_auth_id?: string } = {};
  try {
    payload = JSON.parse(
      Buffer.from(token.split('.')[1] ?? '', 'base64url').toString() || '{}',
    ) as { cm_auth_id?: string };
  } catch {
    return false;
  }
  if (!payload.cm_auth_id) return false;
  try {
    const caller = new Norbix({
      projectId,
      bearerToken: token,
      env: NORBIX_ENV,
    });
    await caller.api.membership.getUser({ id: payload.cm_auth_id });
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
    // out; a caller this route cannot check just gets no names.
    return NextResponse.json({ error: 'Sign in first.' }, { status: 403 });
  }
  const mechanicRole = process.env.MECHANIC_ROLE_ID?.trim();
  // No role id set: answer nobody (an empty filter would list every user).
  if (!mechanicRole) return NextResponse.json({ people: [] });
  const res = await serviceClient({
    projectId: setup.projectId,
    apiKey: setup.apiKey,
  }).api.membership.getUsers({ roleNames: [mechanicRole], pageSize: 200 });
  const people = (res.list?.items ?? [])
    .filter((u) => (u.roles ?? []).includes(mechanicRole))
    .map((u) => ({ id: u.id, name: u.generalInfo?.displayName ?? u.id }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return NextResponse.json({ people });
}
