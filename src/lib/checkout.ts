import { siteConfig } from './config';

export interface CartLine {
  variantId: string;
  numericId: string;
  productId: string;
  productTitle: string;
  variantTitle: string;
  image: string | null;
  price: number;
  currencyCode: string;
  qty: number;
}

const CHECKOUT_DOMAIN =
  process.env.NEXT_PUBLIC_SHOPIFY_CHECKOUT_DOMAIN || siteConfig.brand.domain || '';

/**
 * Shopify cart permalink: /cart/{variant_id}:{qty},...?discount={code}
 * Variant ids must be numeric, not Storefront GIDs.
 */
export function cartPermalink(lines: CartLine[], discount?: string): string {
  if (!lines.length) return `https://${CHECKOUT_DOMAIN}/cart`;
  const path = lines
    .filter((l) => l.qty > 0)
    .map((l) => `${l.numericId}:${l.qty}`)
    .join(',');
  const url = new URL(`https://${CHECKOUT_DOMAIN}/cart/${path}`);
  if (discount) url.searchParams.set('discount', discount);
  if (siteConfig.utm.enabled) {
    url.searchParams.set('utm_source', siteConfig.utm.source);
    url.searchParams.set('utm_medium', siteConfig.utm.medium);
    url.searchParams.set('utm_campaign', siteConfig.utm.campaign);
  }
  return url.toString();
}

export function formatMoney(
  amount: number,
  currencyCode: string,
  locale: string = siteConfig.brand.locale ?? 'en-AU'
): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currencyCode,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currencyCode} ${amount.toFixed(2)}`;
  }
}
