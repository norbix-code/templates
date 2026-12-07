// The names and offers answers the clinic pages show, for a signed-in caller.
// Read with the server's key, so no demo login needs the right to list users
// (that right would show every visitor's email). It answers only for the
// clinic's own people: staff (Reception, Vet) and owners (Pet owner), never
// for a visitor who signed up.
import { NextResponse } from 'next/server';
import { Norbix } from '@norbix.ai/ts';
import { portalSetup } from '../../lib/portalSetup';
import { serviceClient } from '../../lib/serverNorbix';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ROLE_IDS = ['RECEPTION_ROLE_ID', 'VET_ROLE_ID', 'OWNER_ROLE_ID'];

export interface PersonInfo {
  id: string;
  name: string;
  /** Norbix marketing preferences: true when the person said no to offers. */
  blocksOffers: boolean;
}

/** The caller is a signed-in user of this project: their token reads their own login. */
async function signedIn(projectId: string, request: Request): Promise<boolean> {
  const token = request.headers
    .get('authorization')
    ?.replace(/^Bearer\s+/i, '');
  if (!token) return false;
  const payload = JSON.parse(
    Buffer.from(token.split('.')[1] ?? '', 'base64url').toString() || '{}',
  ) as {
    cm_auth_id?: string;
  };
  if (!payload.cm_auth_id) return false;
  try {
    const caller = new Norbix({
      projectId,
      bearerToken: token,
      env: process.env.ENV || undefined,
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
  const roleNames = ROLE_IDS.map((k) => process.env[k]?.trim()).filter(
    Boolean,
  ) as string[];
  // No role ids set: answer nobody (an empty filter would list every user).
  if (roleNames.length === 0) return NextResponse.json({ people: [] });
  const res = await serviceClient({
    projectId: setup.projectId,
    apiKey: setup.apiKey,
  }).api.membership.getUsers({ roleNames, pageSize: 200 });
  const people: PersonInfo[] = (res.list?.items ?? []).map((u) => {
    const info = u.generalInfo;
    return {
      id: u.id,
      name:
        [info?.firstName, info?.lastName].filter(Boolean).join(' ') ||
        info?.displayName ||
        u.id,
      blocksOffers: info?.blockAllMarketingMessages ?? true,
    };
  });
  return NextResponse.json({ people });
}
