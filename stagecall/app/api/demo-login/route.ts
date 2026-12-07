// The live demo's "Look around" and "Try as manager" buttons. The server signs
// in with the demo login from its environment (DEMO_VIEWER_* / DEMO_MANAGER_*)
// and hands the browser only the session token, the same thing a normal
// sign-in gives. The password never leaves the server. Off outside demo mode.
import { NextResponse } from 'next/server';
import { Norbix } from '@norbix.ai/ts';
import { demoCredentials, demoSettings, type DemoLogin } from '../../lib/demo';
import { portalSetup } from '../../lib/portalSetup';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  if (!demoSettings().on) {
    return NextResponse.json({ error: 'Not a demo.' }, { status: 404 });
  }
  const body = (await request.json().catch(() => ({}))) as { who?: string };
  const who: DemoLogin | null =
    body.who === 'viewer' || body.who === 'manager' ? body.who : null;
  const login = who ? demoCredentials(who) : null;
  const { projectId } = portalSetup();
  if (!who || !login || !projectId) {
    return NextResponse.json(
      { error: 'This demo login is not set up.' },
      { status: 400 },
    );
  }
  try {
    const norbix = new Norbix({ projectId, env: process.env.ENV || undefined });
    const res = await norbix.login({
      userName: login.email,
      password: login.password,
    });
    if (!res.bearerToken) throw new Error('no token');
    return NextResponse.json({
      bearerToken: res.bearerToken,
      userId: res.userId ?? '',
    });
  } catch {
    return NextResponse.json(
      { error: 'The demo sign-in failed. Please try again.' },
      { status: 502 },
    );
  }
}
