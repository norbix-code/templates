// What the Benchwise pages need to know about the project, read from the
// server's settings (.env). No secret is in here: all four values are ids.
//
//   FILES_INTEGRATION_ID  the storage the CVs go to (int_…)
//   TRIAGE_WORKFLOW_ID    the workflow "CV triage" (wf_…): a lead's answer resumes it
//   HR_ROLE_ID            the project role "HR": who gets Hannah's pages
//   LEAD_ROLE_ID          the project role "Project lead"
//   DEMO_*_ROLE_ID        the live demo's two roles (only used with DEMO_MODE=true)
import { NextResponse } from 'next/server';
import { benchwiseIds } from '../../lib/benchwise';
import { demoSettings } from '../../lib/demo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  const demo = demoSettings();
  return NextResponse.json({
    ...benchwiseIds(),
    // The live demo: which roles are the demo logins, and the limits (no secret).
    demo: {
      on: demo.on,
      allowSignUp: demo.allowSignUp,
      aiStepsPerDay: demo.aiStepsPerDay,
      viewerRoleId: process.env.DEMO_VIEWER_ROLE_ID?.trim() || null,
      managerRoleId: process.env.DEMO_MANAGER_ROLE_ID?.trim() || null,
    },
  });
}
