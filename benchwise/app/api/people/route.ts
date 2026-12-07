// GET /api/people — the names of Benchwise's own people (HR and the project
// leads), for any signed-in caller. Read on the server with the service
// user's key, so no login needs the right to list every user: that right
// would show every visitor's email in the live demo.
import { NextResponse } from 'next/server';
import { notSetUpResponse } from '../../lib/portalSetup';
import { benchwiseIds, server } from '../../lib/benchwise';
import { callerFrom } from '../../lib/leadAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface User {
  id?: string;
  roles?: string[];
  generalInfo?: { displayName?: string; firstName?: string; lastName?: string };
}

export async function GET(request: Request): Promise<Response> {
  const s = server();
  if (!s) return notSetUpResponse();
  if (!(await callerFrom(request, s.projectId))) {
    return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  }
  const { hrRoleId, leadRoleId } = benchwiseIds();
  const ours = new Set(
    ['HR', 'Project lead', hrRoleId, leadRoleId].filter(Boolean) as string[],
  );
  const res = await s.norbix.api.membership.getUsers({ pageSize: 200 });
  const people = ((res.list?.items ?? []) as User[])
    .filter((u) => u.id && (u.roles ?? []).some((r) => ours.has(r)))
    .map((u) => {
      const g = u.generalInfo;
      const name =
        g?.displayName || [g?.firstName, g?.lastName].filter(Boolean).join(' ');
      return { id: u.id as string, name };
    })
    .filter((p) => p.name);
  return NextResponse.json({ people });
}
