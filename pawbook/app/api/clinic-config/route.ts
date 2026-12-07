// What the clinic pages need to know about the project, read from the
// server's settings (.env.local, written by npm run setup). No secret is in here:
// every value is an id.
//
//   FILES_INTEGRATION_ID   the storage the pet records go to (int_…)
//   SMS_INTEGRATION_ID     the SMS integration offers go through (int_…)
//   OFFER_SMS_TEMPLATE_ID  the SMS template "New in the clinic" (tmpl_…)
//   RECEPTION_ROLE_ID      the project role "Reception": who gets the Offers page
//   VET_ROLE_ID            the project role "Vet"
//   DEMO_VIEWER_ROLE_ID, DEMO_MANAGER_ROLE_ID   the live demo's two roles
//   DEMO_MODE and the DEMO_* limits (app/lib/demo.ts)
//   OWNER_ROLE_ID          the project role "Pet owner": every owner's Norbix person has it
import { NextResponse } from 'next/server';
import { demoSettings } from '../../lib/demo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const read = (name: string) => process.env[name]?.trim() || null;

export async function GET(): Promise<Response> {
  return NextResponse.json({
    filesIntegrationId: read('FILES_INTEGRATION_ID'),
    smsIntegrationId: read('SMS_INTEGRATION_ID'),
    offerTemplateId: read('OFFER_SMS_TEMPLATE_ID'),
    receptionRoleId: read('RECEPTION_ROLE_ID'),
    vetRoleId: read('VET_ROLE_ID'),
    ownerRoleId: read('OWNER_ROLE_ID'),
    demoViewerRoleId: read('DEMO_VIEWER_ROLE_ID'),
    demoManagerRoleId: read('DEMO_MANAGER_ROLE_ID'),
    // The live demo (DEMO_MODE): the sign-in page's banner and buttons, and
    // the limits the pages show. No password: those stay on the server.
    demo: demoSettings(),
  });
}
