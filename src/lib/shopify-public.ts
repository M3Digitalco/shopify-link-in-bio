import 'server-only';
import type { Product, Variant } from './shopify';

/**
 * Catalogue source that needs no app, no token and no store permissions: the
 * storefront's own public `/products.json` feed.
 *
 * Trade-offs against the Storefront API, all of which matter:
 *  - It is not a versioned, supported API. Shopify can change or disable it,
 *    and a store can turn it off. Treat it as a stopgap, not an endpoint to
 *    build a business on.
 *  - It exposes only published products, which is what we want here anyway.
 *  - There is no inventory quantity, only a per-variant `available` boolean.
 *  - Prices come back as plain strings with no currency code, so the currency
 *    is taken from site.json rather than the feed.
 */

const LIMIT = 250;

interface PublicVariant {
  id: number;
  title: string;
  price: string;
  compare_at_price: string | null;
  available: boolean;
  featured_image: { src: string } | null;
  option1: string | null;
  option2: string | null;
  option3: string | null;
}

interface PublicProduct {
  id: number;
  handle: string;
  title: string;
  body_html: string;
  tags: string[];
  images: { src: string; width?: number; height?: number }[];
  options?: { name: string; position: number }[];
  variants: PublicVariant[];
}

/** body_html is trusted store copy, but it is still markup — strip it to text. */
function toText(html: string, max = 240): string {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Shopify CDN images accept sizing params, so ask for the size we render. */
function sized(src: string, px: number): string {
  try {
    const url = new URL(src);
    url.searchParams.set('width', String(px));
    return url.toString();
  } catch {
    return src;
  }
}

function normalise(p: PublicProduct, currencyCode: string): Product {
  const optionNames = (p.options ?? []).map((o) => o.name);
  const money = (amount: string) => ({ amount, currencyCode });

  const variants: Variant[] = p.variants.map((v) => {
    const values = [v.option1, v.option2, v.option3];
    return {
      id: `gid://shopify/ProductVariant/${v.id}`,
      numericId: String(v.id), // exactly what the /cart permalink needs
      title: v.title,
      availableForSale: v.available,
      price: money(v.price),
      compareAtPrice:
        v.compare_at_price && Number(v.compare_at_price) > Number(v.price)
          ? money(v.compare_at_price)
          : null,
      selectedOptions: values
        .map((value, i) => ({ name: optionNames[i] ?? `Option ${i + 1}`, value: value ?? '' }))
        .filter((o) => o.value),
      image: v.featured_image ? { url: sized(v.featured_image.src, 400), altText: p.title } : null,
    };
  });

  const cheapest = variants.reduce(
    (lo, v) => (Number(v.price.amount) < Number(lo.price.amount) ? v : lo),
    variants[0]
  );
  const image = p.images[0];

  return {
    id: `gid://shopify/Product/${p.id}`,
    handle: p.handle,
    title: p.title,
    description: toText(p.body_html ?? ''),
    tags: p.tags ?? [],
    featuredImage: image
      ? {
          url: sized(image.src, 800),
          altText: p.title,
          width: image.width ?? 800,
          height: image.height ?? 800,
        }
      : null,
    price: cheapest?.price ?? money('0'),
    compareAtPrice: cheapest?.compareAtPrice ?? null,
    availableForSale: variants.some((v) => v.availableForSale),
    variants,
  };
}

async function fetchJson(url: string, revalidate: number): Promise<PublicProduct[]> {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    next: { revalidate },
  });
  if (!res.ok) throw new Error(`${url} responded ${res.status}`);
  const json = (await res.json()) as { products?: PublicProduct[] };
  return json.products ?? [];
}

export async function getPublicCatalog(
  domain: string,
  handles: (string | null)[],
  limit: number,
  currencyCode: string,
  revalidate = 300
): Promise<{ products: Product[]; byCollection: Record<string, string[]> }> {
  const base = `https://${domain.replace(/^https?:\/\//, '').replace(/\/$/, '')}`;
  const all = await fetchJson(`${base}/products.json?limit=${LIMIT}`, revalidate);

  const products = all.map((p) => normalise(p, currencyCode));
  const byId = new Map(products.map((p) => [p.id, p]));
  const byCollection: Record<string, string[]> = {};

  // Sequential, not parallel: this is an unmetered public endpoint and a burst
  // of simultaneous requests is the thing most likely to get rate-limited. The
  // results are cached by `revalidate`, so the cost is paid once per window.
  for (const h of handles.filter((x): x is string => Boolean(x))) {
    try {
      const items = await fetchJson(
        `${base}/collections/${encodeURIComponent(h)}/products.json?limit=${LIMIT}`,
        revalidate
      );
      const ids: string[] = [];
      for (const raw of items) {
        const p = normalise(raw, currencyCode);
        if (!byId.has(p.id)) byId.set(p.id, p);
        ids.push(p.id);
      }
      byCollection[h] = ids;
    } catch (err) {
      // A collection that fails just yields an empty chip, which the carousel
      // then hides. It must not take the page down.
      console.error(`[shopify-public] collection ${h} failed:`, err);
      byCollection[h] = [];
    }
  }

  return { products: Array.from(byId.values()).slice(0, limit), byCollection };
}
