import 'server-only';
import { siteConfig } from './config';

// The Storefront API answers on the shop's own domain as well as *.myshopify.com,
// so the public checkout domain works when no admin-set domain is configured.
const DOMAIN =
  process.env.SHOPIFY_STORE_DOMAIN ||
  process.env.NEXT_PUBLIC_SHOPIFY_CHECKOUT_DOMAIN ||
  siteConfig.brand.domain;
const VERSION = process.env.SHOPIFY_API_VERSION ?? '2025-01';

/**
 * Two kinds of Storefront token exist and they use DIFFERENT headers:
 *  - private (Headless channel, server-side only) -> Shopify-Storefront-Private-Token
 *  - public  (legacy custom app)                  -> X-Shopify-Storefront-Access-Token
 * Sending a private token under the public header fails to authenticate, so the
 * header is chosen by which env var is set. Private wins when both are present.
 */
const PRIVATE_TOKEN = process.env.SHOPIFY_STOREFRONT_PRIVATE_TOKEN;
const PUBLIC_TOKEN = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
const TOKEN = PRIVATE_TOKEN ?? PUBLIC_TOKEN;

/**
 * No token is not fatal. This storefront serves the unauthenticated Storefront
 * API, which covers everything here except `quantityAvailable` (that needs the
 * unauthenticated_read_product_inventory scope, so no query may request it).
 * A token is still preferred: it is versioned access the merchant controls.
 */
function authHeader(): Record<string, string> {
  if (PRIVATE_TOKEN) return { 'Shopify-Storefront-Private-Token': PRIVATE_TOKEN };
  if (PUBLIC_TOKEN) return { 'X-Shopify-Storefront-Access-Token': PUBLIC_TOKEN };
  return {};
}

export interface Money {
  amount: string;
  currencyCode: string;
}

export interface Variant {
  id: string;
  numericId: string;
  title: string;
  availableForSale: boolean;
  price: Money;
  compareAtPrice: Money | null;
  selectedOptions: { name: string; value: string }[];
  image: { url: string; altText: string | null } | null;
}

export interface Product {
  id: string;
  handle: string;
  title: string;
  description: string;
  tags: string[];
  featuredImage: { url: string; altText: string | null; width: number; height: number } | null;
  price: Money;
  compareAtPrice: Money | null;
  availableForSale: boolean;
  variants: Variant[];
}

class ShopifyConfigError extends Error {}

/** Strip the Storefront GID down to the numeric id used by /cart permalinks. */
export function toNumericId(gid: string): string {
  const m = /(\d+)(?:\?.*)?$/.exec(gid);
  return m ? m[1] : gid;
}

export async function storefront<T>(
  query: string,
  variables: Record<string, unknown> = {},
  revalidate = 300
): Promise<T> {
  if (!DOMAIN) {
    throw new ShopifyConfigError(
      'No Shopify domain: set SHOPIFY_STORE_DOMAIN or NEXT_PUBLIC_SHOPIFY_CHECKOUT_DOMAIN'
    );
  }
  const res = await fetch(`https://${DOMAIN}/api/${VERSION}/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeader(),
    },
    body: JSON.stringify({ query, variables }),
    next: { revalidate },
  });

  if (!res.ok) {
    throw new Error(`Shopify Storefront API ${res.status}: ${await res.text()}`);
  }
  const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length) {
    throw new Error(`Shopify Storefront API: ${json.errors.map((e) => e.message).join('; ')}`);
  }
  if (!json.data) throw new Error('Shopify Storefront API returned no data');
  return json.data;
}

const PRODUCT_FRAGMENT = /* GraphQL */ `
  fragment ProductCard on Product {
    id
    handle
    title
    description(truncateAt: 240)
    tags
    availableForSale
    featuredImage {
      url(transform: { maxWidth: 800, maxHeight: 800, crop: CENTER })
      altText
      width
      height
    }
    priceRange {
      minVariantPrice {
        amount
        currencyCode
      }
    }
    compareAtPriceRange {
      minVariantPrice {
        amount
        currencyCode
      }
    }
    variants(first: 25) {
      nodes {
        id
        title
        availableForSale
        price {
          amount
          currencyCode
        }
        compareAtPrice {
          amount
          currencyCode
        }
        selectedOptions {
          name
          value
        }
        image {
          url(transform: { maxWidth: 400, maxHeight: 400, crop: CENTER })
          altText
        }
      }
    }
  }
`;

/* eslint-disable @typescript-eslint/no-explicit-any */
function normalise(node: any): Product {
  const compareAt = node.compareAtPriceRange?.minVariantPrice;
  const price = node.priceRange.minVariantPrice;
  return {
    id: node.id,
    handle: node.handle,
    title: node.title,
    description: node.description ?? '',
    tags: node.tags ?? [],
    featuredImage: node.featuredImage ?? null,
    price,
    compareAtPrice:
      compareAt && Number(compareAt.amount) > Number(price.amount) ? compareAt : null,
    availableForSale: node.availableForSale,
    variants: (node.variants?.nodes ?? []).map((v: any) => ({
      id: v.id,
      numericId: toNumericId(v.id),
      title: v.title,
      availableForSale: v.availableForSale,
      price: v.price,
      compareAtPrice:
        v.compareAtPrice && Number(v.compareAtPrice.amount) > Number(v.price.amount)
          ? v.compareAtPrice
          : null,
      selectedOptions: v.selectedOptions ?? [],
      image: v.image ?? null,
    })),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export async function getProducts(limit = 12): Promise<Product[]> {
  const data = await storefront<{ products: { nodes: unknown[] } }>(
    /* GraphQL */ `
      ${PRODUCT_FRAGMENT}
      query Products($limit: Int!) {
        products(first: $limit, sortKey: BEST_SELLING) {
          nodes {
            ...ProductCard
          }
        }
      }
    `,
    { limit }
  );
  return data.products.nodes.map(normalise);
}

export async function getCollectionProducts(
  handle: string,
  limit = 12
): Promise<Product[]> {
  const data = await storefront<{ collection: { products: { nodes: unknown[] } } | null }>(
    /* GraphQL */ `
      ${PRODUCT_FRAGMENT}
      query CollectionProducts($handle: String!, $limit: Int!) {
        collection(handle: $handle) {
          products(first: $limit) {
            nodes {
              ...ProductCard
            }
          }
        }
      }
    `,
    { handle, limit }
  );
  return (data.collection?.products.nodes ?? []).map(normalise);
}

/**
 * Loads every collection declared in site.json plus the default feed, in one
 * pass, so collection chips filter client-side with no request per tap.
 * A collection that fails to load is reported but does not take the page down.
 */
/** The domain shipped in the example config. Until someone replaces it there
 *  is no shop to call, so the fetches below are skipped rather than failed:
 *  a first run that prints a wall of red reads as broken software when it is
 *  really just unconfigured. */
const PLACEHOLDER_DOMAINS = new Set(['your-store.myshopify.com', 'example.myshopify.com']);

export function isUnconfigured(): boolean {
  return !DOMAIN || PLACEHOLDER_DOMAINS.has(DOMAIN);
}

/** Sample catalogue, dev only, so the design can be worked on before the
 *  store is connected. */
async function sampleCatalogue(limit: number) {
  const { MOCK_PRODUCTS, MOCK_COLLECTIONS } = await import('./mock');
  return { products: MOCK_PRODUCTS.slice(0, limit), byCollection: MOCK_COLLECTIONS, mock: true };
}

export async function getCatalog(
  handles: (string | null)[],
  limit: number
): Promise<{
  products: Product[];
  byCollection: Record<string, string[]>;
  error?: string;
  mock?: boolean;
  source?: 'storefront' | 'storefront-public' | 'public-json';
}> {
  // Source order: Storefront API (tokenless works on this shop) -> the public
  // /products.json feed -> mock in dev. The feed stays as a fallback because
  // unauthenticated Storefront access is the merchant's setting, not a contract.
  if (isUnconfigured()) {
    console.info(
      `[shopify] No store connected yet. Showing the sample catalogue. ` +
        `Set brand.domain in config/site.json to your shop to see real products.`
    );
    if (process.env.NODE_ENV !== 'production') return sampleCatalogue(limit);
    return { products: [], byCollection: {}, error: 'Catalogue unavailable' };
  }

  const fallbackToFeed = async (why: unknown) => {
    console.error('[shopify] Storefront API unavailable, using public feed:', why);
    const publicDomain =
      process.env.NEXT_PUBLIC_SHOPIFY_CHECKOUT_DOMAIN || siteConfig.brand.domain;
    if (publicDomain) {
      try {
        const { getPublicCatalog } = await import('./shopify-public');
        const out = await getPublicCatalog(
          publicDomain,
          handles,
          limit,
          siteConfig.brand.currencyCode ?? 'NZD'
        );
        if (out.products.length) return { ...out, source: 'public-json' as const };
      } catch (err) {
        console.error('[shopify] public JSON catalogue failed:', err);
      }
    }
    if (process.env.NODE_ENV !== 'production') return sampleCatalogue(limit);
    return { products: [], byCollection: {}, error: 'Catalogue unavailable' };
  };

  try {
    const all = await getProducts(limit);
    const byCollection: Record<string, string[]> = {};
    const map = new Map(all.map((p) => [p.id, p]));

    await Promise.all(
      handles
        .filter((h): h is string => Boolean(h))
        .map(async (h) => {
          try {
            const items = await getCollectionProducts(h, limit);
            for (const p of items) if (!map.has(p.id)) map.set(p.id, p);
            byCollection[h] = items.map((p) => p.id);
          } catch {
            byCollection[h] = [];
          }
        })
    );

    if (!all.length) return fallbackToFeed('Storefront API returned no products');
    return {
      products: Array.from(map.values()),
      byCollection,
      source: TOKEN ? ('storefront' as const) : ('storefront-public' as const),
    };
  } catch (err) {
    // Detail stays in the server log; shoppers get a neutral message rather
    // than our env var names.
    return fallbackToFeed(err);
  }
}

/**
 * Ask Shopify whether a discount code would actually apply.
 *
 * The probe must satisfy the discount's own conditions or Shopify rightly says
 * no: a bundle code with a minimum of 3 items from one collection is not
 * applicable to a single item from somewhere else. Pass a variant the offer
 * covers and the quantity it requires.
 *
 * The page must never advertise a discount the shop will not honour: a shopper
 * who is shown a saving and then charged full price at checkout has been misled.
 * Codes live in Shopify admin, so the only honest check is to ask Shopify.
 *
 * Probes with a throwaway cart (cartCreate does not reserve stock or create an
 * order) and caches the answer, so this costs one request per code per hour.
 */
export async function isDiscountApplicable(
  code: string | null | undefined,
  variantId: string | undefined,
  quantity = 1
): Promise<boolean> {
  if (!code || !variantId || isUnconfigured()) return false;
  try {
    const data = await storefront<{
      cartCreate: { cart: { discountCodes: { code: string; applicable: boolean }[] } | null };
    }>(
      /* GraphQL */ `
        mutation ProbeDiscount($lines: [CartLineInput!]!, $codes: [String!]) {
          cartCreate(input: { lines: $lines, discountCodes: $codes }) {
            cart {
              discountCodes {
                code
                applicable
              }
            }
          }
        }
      `,
      { lines: [{ merchandiseId: variantId, quantity }], codes: [code] },
      3600
    );
    return data.cartCreate.cart?.discountCodes?.some((d) => d.applicable) ?? false;
  } catch (err) {
    // If we cannot confirm it, we do not claim it.
    console.error(`[shopify] could not verify discount ${code}:`, err);
    return false;
  }
}

/** Any purchasable variant id, for probing discounts. Cached for an hour. */
export async function anyVariantId(): Promise<string | undefined> {
  try {
    const data = await storefront<{
      products: { nodes: { variants: { nodes: { id: string }[] } }[] };
    }>(
      /* GraphQL */ `
        {
          products(first: 1) {
            nodes {
              variants(first: 1) {
                nodes {
                  id
                }
              }
            }
          }
        }
      `,
      {},
      3600
    );
    return data.products.nodes[0]?.variants.nodes[0]?.id;
  } catch {
    return undefined;
  }
}
