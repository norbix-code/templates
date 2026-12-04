// Who is calling a /api/lead/* route: the signed-in project lead.
//
// The browser sends the user's own Norbix token. The token is read for the
// login id, then used once against Norbix (the user's own record): Norbix
// answers only for a real, unexpired token, so the id is the caller's. The
// user must have the role "Project lead" (LEAD_ROLE_ID) or "HR" (HR_ROLE_ID).
import 'server-only';
import { Norbix, NORBIX_API_URL, NORBIX_HUB_URL } from '@norbix.ai/ts';
import { loginIdFromToken } from '../../src/features/auth/loginId';
import { benchwiseIds } from './benchwise';
import { NORBIX_ENV } from './serverNorbix';

export interface Caller {
  userId: string;
  isLead: boolean;
  isHr: boolean;
}

export async function callerFrom(
  request: Request,
  projectId: string,
): Promise<Caller | null> {
  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const userId = token ? loginIdFromToken(token) : null;
  if (!token || !userId) return null;

  const asUser = new Norbix({
    projectId,
    bearerToken: token,
    env: NORBIX_ENV,
    baseUrl: {
      api: process.env.API_BASE_URL ?? NORBIX_API_URL,
      hub: process.env.HUB_BASE_URL ?? NORBIX_HUB_URL,
    },
  });
  try {
    const res = await asUser.api.membership.getUser({ id: userId });
    const roles = (res.user?.roles ?? []) as string[];
    const { hrRoleId, leadRoleId } = benchwiseIds();
    return {
      userId,
      isLead:
        roles.includes('Project lead') ||
        (!!leadRoleId && roles.includes(leadRoleId)),
      isHr: roles.includes('HR') || (!!hrRoleId && roles.includes(hrRoleId)),
    };
  } catch {
    return null;
  }
}
