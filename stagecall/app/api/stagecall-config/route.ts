// What the Stagecall pages need to know about the project, read from the
// server's settings (.env). No secret is in here: ids and public links.
//
//   FILES_INTEGRATION_ID  the storage the slides go to (int_…)
//   REVIEW_WORKFLOW_ID    the workflow "Proposal review" (wf_…), for the organiser's decision
//   ORGANISER_ROLE_ID     the project role "Organiser" (its id; the name works too)
//   SPEAKER_ROLE_ID       the project role "Speaker"
//   TICKET_PAYMENT_LINK   the Stripe test-mode Payment Link of the two-day pass
//   VOLUNTEER_CHAT_URL    where the ticket webhook goes, to show the volunteers' chat
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const read = (name: string) => process.env[name]?.trim() || null;

export async function GET(): Promise<Response> {
  return NextResponse.json({
    filesIntegrationId: read('FILES_INTEGRATION_ID'),
    reviewWorkflowId: read('REVIEW_WORKFLOW_ID'),
    organiserRoleId: read('ORGANISER_ROLE_ID'),
    speakerRoleId: read('SPEAKER_ROLE_ID'),
    ticketPaymentLink: read('TICKET_PAYMENT_LINK'),
    volunteerChatUrl: read('VOLUNTEER_CHAT_URL'),
  });
}
