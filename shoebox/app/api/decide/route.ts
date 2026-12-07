// The live demo's "Try as manager" answers the invoice that waits for Mia
// (Approve / Send back) through this route, not straight from the browser.
//
// Why: a browser answers a waiting run by its key, and that call needs
// Norbix's `code:execute` on the workflow, the same right that starts the
// workflow by hand (`npm run test:demo-access` showed it). A visitor must never
// start "Invoice inbox" (an AI reading), so the demo-manager role has no
// `code:execute`. The server finds the waiting run and answers it by its id
// with its own key (role "Shoebox app server": `code:read` and Norbix's
// "override a waiting approval"), only for a caller whose token is the
// demo-manager login. The run records the answer as an override.
// Mia herself answers from her browser with her own role.
import { NextResponse } from 'next/server';
import { Norbix } from '@norbix.ai/ts';
import { demoSettings } from '../../lib/demo';
import { portalSetup } from '../../lib/portalSetup';
import { serviceClient } from '../../lib/serverNorbix';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DECISIONS = new Set(['approved', 'rejected']);
const RECORD_ID = /^[a-f0-9]{24}$/;

/** Is the caller's token the demo-manager login? */
async function demoManager(
  projectId: string,
  request: Request,
): Promise<boolean> {
  const roleId = process.env.DEMO_MANAGER_ROLE_ID;
  const token = request.headers
    .get('authorization')
    ?.replace(/^Bearer\s+/i, '');
  if (!roleId || !token) return false;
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
    // Norbix checks the token: a made-up one cannot read the login.
    const caller = new Norbix({
      projectId,
      bearerToken: token,
      env: process.env.ENV || undefined,
    });
    const user = await caller.api.membership.getUser({ id: userId });
    return (user.user?.roles ?? []).map(String).includes(roleId);
  } catch {
    return false;
  }
}

export async function POST(request: Request): Promise<Response> {
  const setup = portalSetup();
  const workflowId = process.env.INBOX_WORKFLOW_ID;
  if (!demoSettings().on || !setup.projectId || !setup.apiKey || !workflowId) {
    return NextResponse.json({ error: 'Not open here.' }, { status: 404 });
  }
  const body = (await request.json().catch(() => ({}))) as {
    invoiceId?: unknown;
    decision?: unknown;
  };
  const invoiceId = String(body.invoiceId ?? '');
  const decision = String(body.decision ?? '');
  if (!RECORD_ID.test(invoiceId) || !DECISIONS.has(decision)) {
    return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
  }
  if (!(await demoManager(setup.projectId, request))) {
    // 403, not 401: the app takes any 401 as "your session ended".
    return NextResponse.json(
      { error: 'Only the demo manager answers here.' },
      { status: 403 },
    );
  }
  const norbix = serviceClient({
    projectId: setup.projectId,
    apiKey: setup.apiKey,
  });
  try {
    // By the run's id, not by its key: Norbix honours the override right only
    // on the run-id call (resume-by-key answers "Only an assignee …").
    const waiting = await norbix.api.code.getCodeWorkflowWaitingRuns({
      workflowId,
      key: `invoice-${invoiceId}`,
    });
    const run = waiting.list?.items?.[0];
    if (!run?.runId) {
      return NextResponse.json(
        { error: 'This invoice no longer waits for an answer.' },
        { status: 409 },
      );
    }
    await norbix.api.code.resumeCodeWorkflowRun({
      runId: run.runId,
      decision,
      reason: 'Live demo: answered by the demo manager.',
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('decide failed:', (e as Error)?.message ?? e);
    return NextResponse.json(
      { error: 'Norbix did not take the answer. Try again later.' },
      { status: 502 },
    );
  }
}
