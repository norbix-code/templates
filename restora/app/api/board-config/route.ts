// What the board pages need to know about the project, read from the server's
// settings (.env.local). No secret is in here: ids and the demo's limits.
//
//   FILES_INTEGRATION_ID  the storage the card photos go to (int_…)
//   OWNER_ROLE_ID         the project role "Owner": who gets the whole board
//   MECHANIC_ROLE_ID      the project role "Mechanic": who can be given a card
//   DEMO_VIEWER_ROLE_ID, DEMO_MANAGER_ROLE_ID   the live demo's two roles
//   DEMO_*                the live demo's switch and limits (app/lib/demo.ts)
import { NextResponse } from 'next/server';
import { demoSettings } from '../../lib/demo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const id = (name: string) => process.env[name]?.trim() || null;

export async function GET(): Promise<Response> {
  return NextResponse.json({
    filesIntegrationId: id('FILES_INTEGRATION_ID'),
    ownerRoleId: id('OWNER_ROLE_ID'),
    mechanicRoleId: id('MECHANIC_ROLE_ID'),
    demoViewerRoleId: id('DEMO_VIEWER_ROLE_ID'),
    demoManagerRoleId: id('DEMO_MANAGER_ROLE_ID'),
    demo: demoSettings(),
  });
}
