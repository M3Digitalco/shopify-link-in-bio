'use client';

import type { CartLine } from './checkout';

type EventName = 'PageView' | 'ViewContent' | 'AddToCart' | 'InitiateCheckout';

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

export function newEventId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function cookie(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  return document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${name}=`))
    ?.split('=')[1];
}

/**
 * Fires the browser Pixel and the server CAPI route with the SAME event_id so
 * Meta deduplicates them. Never throws into the UI — tracking must not be able
 * to break a tap.
 */
export function trackPixel(
  name: EventName,
  custom: Record<string, unknown> = {},
  eventId: string
): void {
  try {
    window.fbq?.('track', name, custom, { eventID: eventId });
  } catch {
    /* pixel blocked or not loaded */
  }
}

export async function trackCapi(
  name: EventName,
  custom: Record<string, unknown> = {},
  eventId: string
): Promise<void> {
  try {
    const body = JSON.stringify({
      eventName: name,
      eventId,
      eventSourceUrl: window.location.href,
      customData: custom,
      fbp: cookie('_fbp'),
      fbc: cookie('_fbc') ?? fbcFromUrl(),
    });
    // keepalive so the event survives the navigation to Shopify checkout.
    await fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    });
  } catch {
    /* network blocked */
  }
}

/** Fires both channels with one shared event_id so Meta deduplicates them. */
export async function track(
  name: EventName,
  custom: Record<string, unknown> = {},
  eventId: string = newEventId()
): Promise<void> {
  trackPixel(name, custom, eventId);
  await trackCapi(name, custom, eventId);
}

function fbcFromUrl(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const fbclid = new URLSearchParams(window.location.search).get('fbclid');
  return fbclid ? `fb.1.${Date.now()}.${fbclid}` : undefined;
}

export function contentsFromLines(lines: CartLine[]) {
  return {
    content_type: 'product_variant',
    content_ids: lines.map((l) => l.numericId),
    contents: lines.map((l) => ({ id: l.numericId, quantity: l.qty, item_price: l.price })),
    num_items: lines.reduce((n, l) => n + l.qty, 0),
    value: Number(lines.reduce((v, l) => v + l.price * l.qty, 0).toFixed(2)),
    currency: lines[0]?.currencyCode ?? 'AUD',
  };
}
