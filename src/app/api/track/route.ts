import { NextResponse } from 'next/server';
import crypto from 'node:crypto';

export const runtime = 'nodejs';

const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;
const ACCESS_TOKEN = process.env.META_CAPI_ACCESS_TOKEN;
const TEST_CODE = process.env.META_TEST_EVENT_CODE;
const API_VERSION = 'v21.0';

const ALLOWED = new Set(['PageView', 'ViewContent', 'AddToCart', 'InitiateCheckout']);

function hash(value?: string | null): string | undefined {
  if (!value) return undefined;
  return crypto.createHash('sha256').update(value.trim().toLowerCase()).digest('hex');
}

export async function POST(req: Request) {
  if (!PIXEL_ID || !ACCESS_TOKEN) {
    // Not configured: accept and drop, so the client never sees an error.
    return NextResponse.json({ ok: true, skipped: 'capi-not-configured' });
  }

  let body: {
    eventName?: string;
    eventId?: string;
    eventSourceUrl?: string;
    customData?: Record<string, unknown>;
    fbp?: string;
    fbc?: string;
    email?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid json' }, { status: 400 });
  }

  if (!body.eventName || !ALLOWED.has(body.eventName) || !body.eventId) {
    return NextResponse.json({ ok: false, error: 'invalid event' }, { status: 400 });
  }

  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    req.headers.get('x-real-ip') ??
    undefined;

  const payload = {
    data: [
      {
        event_name: body.eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: body.eventId, // dedupes against the browser Pixel
        event_source_url: body.eventSourceUrl,
        action_source: 'website',
        user_data: {
          client_ip_address: ip,
          client_user_agent: req.headers.get('user-agent') ?? undefined,
          fbp: body.fbp,
          fbc: body.fbc,
          em: hash(body.email),
        },
        custom_data: body.customData ?? {},
      },
    ],
    ...(TEST_CODE ? { test_event_code: TEST_CODE } : {}),
  };

  try {
    const res = await fetch(
      `https://graph.facebook.com/${API_VERSION}/${PIXEL_ID}/events?access_token=${encodeURIComponent(
        ACCESS_TOKEN
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok) {
      console.error('[capi]', res.status, await res.text());
      return NextResponse.json({ ok: false }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[capi]', err);
    return NextResponse.json({ ok: false }, { status: 502 });
  }
}
