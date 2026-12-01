import { siteConfig } from './config';

/**
 * Appends the configured UTMs to outbound links, preserving any UTMs already
 * present on the URL and any that arrived on the current page (so traffic from
 * a paid post keeps its real source through to checkout).
 */
export function withUtm(href: string, extra?: Record<string, string>): string {
  if (!siteConfig.utm.enabled) return href;
  let url: URL;
  try {
    url = new URL(href, typeof window === 'undefined' ? 'https://localhost' : window.location.href);
  } catch {
    return href;
  }
  if (!/^https?:$/.test(url.protocol)) return href;

  const inbound = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const defaults: Record<string, string> = {
    utm_source: inbound?.get('utm_source') || siteConfig.utm.source,
    utm_medium: inbound?.get('utm_medium') || siteConfig.utm.medium,
    utm_campaign: inbound?.get('utm_campaign') || siteConfig.utm.campaign,
  };
  const content = inbound?.get('utm_content');
  if (content) defaults.utm_content = content;

  for (const [k, v] of Object.entries({ ...defaults, ...extra })) {
    if (!url.searchParams.has(k) && v) url.searchParams.set(k, v);
  }
  return url.toString();
}
