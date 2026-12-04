// What the Benchwise pages need to know about the project, read from the
// server's settings (.env). No secret is in here: all four values are ids.
//
//   FILES_INTEGRATION_ID  the storage the CVs go to (int_…)
//   TRIAGE_WORKFLOW_ID    the workflow "CV triage" (wf_…): a lead's answer resumes it
//   HR_ROLE_ID            the project role "HR": who gets Hannah's pages
//   LEAD_ROLE_ID          the project role "Project lead"
import { NextResponse } from 'next/server';
import { benchwiseIds } from '../../lib/benchwise';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  return NextResponse.json(benchwiseIds());
}
