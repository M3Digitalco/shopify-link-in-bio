import { NextResponse } from 'next/server';
import { siteConfig } from '@/lib/config';
import { isDiscountApplicable, anyVariantId } from '@/lib/shopify';

export const runtime = 'nodejs';

/**
 * Two ways in, preferred first:
 *  1. Private key + list id  -> server-side bulk subscribe, full marketing consent.
 *  2. Public company id      -> Klaviyo's client API. No secret needed; it is the
 *     same id the shop already serves on every page. With a list id this is a
 *     real consented subscription; without one we only create the profile and
 *     record the event, so nobody is marked as subscribed without consent.
 */
const KEY = process.env.KLAVIYO_PRIVATE_API_KEY;
const LIST_ID = process.env.KLAVIYO_LIST_ID;
const COMPANY_ID =
  process.env.NEXT_PUBLIC_KLAVIYO_COMPANY_ID || siteConfig.email.klaviyoCompanyId;

const REVISION = '2024-10-15';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Never hand out a code the shop would reject. If Shopify says it does not
 * apply, the signup still succeeds, the shopper just is not shown a dead code.
 */
async function ok(consented: boolean) {
  const wanted = siteConfig.email.discountCode ?? null;
  const code = wanted && (await isDiscountApplicable(wanted, await anyVariantId())) ? wanted : null;
  if (wanted && !code) console.error(`[subscribe] discount ${wanted} is not applicable in Shopify`);
  return NextResponse.json({ ok: true, code, consented });
}

async function viaPrivateKey(email: string) {
  const res = await fetch('https://a.klaviyo.com/api/profile-subscription-bulk-create-jobs', {
    method: 'POST',
    headers: {
      Authorization: `Klaviyo-API-Key ${KEY}`,
      'Content-Type': 'application/json',
      accept: 'application/json',
      revision: REVISION,
    },
    body: JSON.stringify({
      data: {
        type: 'profile-subscription-bulk-create-job',
        attributes: {
          profiles: {
            data: [
              {
                type: 'profile',
                attributes: {
                  email,
                  subscriptions: { email: { marketing: { consent: 'SUBSCRIBED' } } },
                },
              },
            ],
          },
        },
        relationships: { list: { data: { type: 'list', id: LIST_ID } } },
      },
    }),
  });
  if (!res.ok) throw new Error(`Klaviyo ${res.status}: ${await res.text()}`);
}

async function viaClientApi(email: string) {
  const base = (path: string) => `https://a.klaviyo.com/client/${path}/?company_id=${COMPANY_ID}`;
  const headers = { 'Content-Type': 'application/json', revision: REVISION };
  const profile = { data: { type: 'profile', attributes: { email } } };

  if (LIST_ID) {
    const res = await fetch(base('subscriptions'), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        data: {
          type: 'subscription',
          attributes: { profile },
          relationships: { list: { data: { type: 'list', id: LIST_ID } } },
        },
      }),
    });
    if (!res.ok) throw new Error(`Klaviyo subscriptions ${res.status}: ${await res.text()}`);
    return true;
  }

  // No list configured: capture the lead without claiming marketing consent.
  const p = await fetch(base('profiles'), { method: 'POST', headers, body: JSON.stringify(profile) });
  if (!p.ok && p.status !== 409) throw new Error(`Klaviyo profiles ${p.status}: ${await p.text()}`);

  const e = await fetch(base('events'), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      data: {
        type: 'event',
        attributes: {
          profile,
          metric: { data: { type: 'metric', attributes: { name: 'Linktree Discount Signup' } } },
          properties: { source: 'linktree', code: siteConfig.email.discountCode ?? null },
        },
      },
    }),
  });
  if (!e.ok) throw new Error(`Klaviyo events ${e.status}: ${await e.text()}`);
  return false;
}

export async function POST(req: Request) {
  let email = '';
  try {
    ({ email } = await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid json' }, { status: 400 });
  }

  if (!EMAIL_RE.test(email ?? '')) {
    return NextResponse.json({ ok: false, error: 'Enter a valid email address' }, { status: 400 });
  }

  try {
    if (KEY && LIST_ID) {
      await viaPrivateKey(email);
      return await ok(true);
    }
    if (COMPANY_ID) {
      return await ok(await viaClientApi(email));
    }
  } catch (err) {
    // Detail stays server-side; shoppers never see our provider or key names.
    console.error('[subscribe] failed:', err);
    return NextResponse.json(
      { ok: false, error: 'Could not sign you up just then. Try again.' },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: false, error: 'Email signup is not configured yet' }, { status: 503 });
}
