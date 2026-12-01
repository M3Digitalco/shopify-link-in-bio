import type { Product } from './shopify';

const IMG = (seed: string) =>
  `https://images.unsplash.com/photo-${seed}?auto=format&fit=crop&w=800&h=800&q=70`;

function make(
  i: number,
  title: string,
  price: number,
  compareAt: number | null,
  img: string,
  tags: string[],
  variants: string[]
): Product {
  const money = (a: number) => ({ amount: a.toFixed(2), currencyCode: 'AUD' });
  return {
    id: `gid://shopify/Product/${1000 + i}`,
    handle: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    title,
    description: 'Sample product — connect the Storefront API to show real catalogue data.',
    tags,
    availableForSale: true,
    featuredImage: { url: IMG(img), altText: title, width: 800, height: 800 },
    price: money(price),
    compareAtPrice: compareAt ? money(compareAt) : null,
    variants: variants.map((v, n) => ({
      id: `gid://shopify/ProductVariant/${(1000 + i) * 10 + n}`,
      numericId: String((1000 + i) * 10 + n),
      title: v,
      availableForSale: n !== variants.length - 1 || variants.length === 1,
      price: money(price),
      compareAtPrice: compareAt ? money(compareAt) : null,
      selectedOptions: [{ name: 'Size', value: v }],
      image: { url: IMG(img), altText: title },
    })),
  };
}

export const MOCK_PRODUCTS: Product[] = [
  make(1, 'Midnight Yuzu', 14, 18, '1544145945-f90425340c7e', ['citrus', 'dark'], ['330ml', '750ml']),
  make(2, 'Blood Orange Reset', 12, null, '1513558161293-cdaf765ed2fd', ['citrus', 'light'], ['330ml']),
  make(3, 'Black Cherry Static', 13, null, '1596462502278-27bfdc403348', ['berry', 'bold'], ['330ml', '750ml']),
  make(4, 'Espresso Nocturne', 16, 20, '1514432324607-a09d9b4aefdd', ['dark', 'dessert'], ['250ml']),
  make(5, 'Pink Grapefruit Dry', 12, null, '1534353473418-4cfa6c56fd38', ['citrus', 'dry'], ['330ml']),
  make(6, 'Wild Raspberry Loud', 13, null, '1497534446932-c925b458314e', ['berry', 'bold'], ['330ml']),
];

export const MOCK_COLLECTIONS: Record<string, string[]> = {
  bestsellers: [MOCK_PRODUCTS[0].id, MOCK_PRODUCTS[2].id, MOCK_PRODUCTS[3].id],
  'new-arrivals': [MOCK_PRODUCTS[0].id, MOCK_PRODUCTS[5].id],
  bundles: [MOCK_PRODUCTS[1].id, MOCK_PRODUCTS[4].id, MOCK_PRODUCTS[5].id],
};
