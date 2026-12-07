// What the invoice inbox pages need to know about the project, read from the
// server's settings (.env). No secret is in here: ids and the demo limits.
//
//   FILES_INTEGRATION_ID  the storage the invoice files go to (int_…)
//   INBOX_WORKFLOW_ID     the workflow "Invoice inbox" (wf_…), for Mia's approvals
//   ACCOUNTANT_ROLE_ID    the project role "Accountant": who gets Mia's page
//   DEMO_VIEWER_ROLE_ID, DEMO_MANAGER_ROLE_ID   the live demo's two roles
//   DEMO_MODE and the DEMO_* limits (app/lib/demo.ts); never a password
import { NextResponse } from 'next/server';
import { demoSettings } from '../../lib/demo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  return NextResponse.json({
    filesIntegrationId: process.env.FILES_INTEGRATION_ID?.trim() || null,
    workflowId: process.env.INBOX_WORKFLOW_ID?.trim() || null,
    accountantRoleId: process.env.ACCOUNTANT_ROLE_ID?.trim() || null,
    demoViewerRoleId: process.env.DEMO_VIEWER_ROLE_ID?.trim() || null,
    demoManagerRoleId: process.env.DEMO_MANAGER_ROLE_ID?.trim() || null,
    demo: demoSettings(),
  });
}
