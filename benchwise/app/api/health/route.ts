// The server's health check: 200 {"ok":true}. It does not call Norbix, so a
// Norbix outage never makes the container look dead.
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export function GET(): Response {
  return NextResponse.json({ ok: true });
}
