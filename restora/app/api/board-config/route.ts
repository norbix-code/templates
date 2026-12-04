// What the board pages need to know about the project, read from the server's
// settings (.env). No secret is in here: all values are ids.
//
//   FILES_INTEGRATION_ID  the storage the card photos go to (int_…)
//   OWNER_ROLE_ID         the project role "Owner": who gets the whole board
//   MECHANIC_ROLE_ID      the project role "Mechanic": who can be given a card
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  return NextResponse.json({
    filesIntegrationId: process.env.FILES_INTEGRATION_ID?.trim() || null,
    ownerRoleId: process.env.OWNER_ROLE_ID?.trim() || null,
    mechanicRoleId: process.env.MECHANIC_ROLE_ID?.trim() || null,
  });
}
