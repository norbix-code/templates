// Small HTTP helpers for the JSON API.

import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * Headers on every answer. HSTS only when the shop is served over https in
 * production (a browser ignores it on http, and localhost must stay http).
 */
export function securityHeaders(
  appUrl: string,
  production: boolean,
  demo = false,
) {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'X-Frame-Options': 'DENY',
  };
  if (production && appUrl.startsWith('https://'))
    headers['Strict-Transport-Security'] =
      'max-age=31536000; includeSubDomains';
  // The live demo is an example, not a shop: search engines stay out.
  if (demo) headers['X-Robots-Tag'] = 'noindex, nofollow';
  return headers;
}

/** An error whose message is safe to show the customer. */
export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function sendJson(res: ServerResponse, status: number, value: unknown) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(value));
}

/** Reads a JSON object body (at most 64 KB). */
export async function readBody(
  req: IncomingMessage,
): Promise<Record<string, unknown>> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 64 * 1024)
      throw new HttpError(413, 'That request is too large.');
    chunks.push(Buffer.from(chunk));
  }
  if (!chunks.length) return {};
  try {
    const value: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw new Error('not an object');
    return value as Record<string, unknown>;
  } catch {
    throw new HttpError(400, 'That request could not be read.');
  }
}

export const text = (value: unknown, max = 200) =>
  typeof value === 'string' && value.trim().length <= max ? value.trim() : '';

export function email(value: unknown): string {
  const address = text(value, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))
    throw new HttpError(400, 'Please enter a valid email address.');
  return address;
}
