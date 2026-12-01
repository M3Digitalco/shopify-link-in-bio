import { siteConfig } from '@/lib/config';
import { getCatalog, isDiscountApplicable } from '@/lib/shopify';
import Background from '@/components/Background';
import Hero from '@/components/Hero';
import LinkButtons from '@/components/LinkButtons';
import ProductCarousel from '@/components/ProductCarousel';
import BundleBuilder from '@/components/BundleBuilder';
import FlavourQuiz from '@/components/FlavourQuiz';
import EmailCapture from '@/components/EmailCapture';
import CartDrawer from '@/components/CartDrawer';
import Footer from '@/components/Footer';

export const revalidate = 300;

export default async function Page() {
  const handles = siteConfig.collections.map((c) => c.handle);
  const { products, byCollection, error, mock, source } = await getCatalog(
    handles,
    siteConfig.carousel.limit
  );

  // Only claim the bundle discount if Shopify would honour it today.
  // Probe with what the bundle actually builds: slot-count items from its own
  // collection, or the probe fails the discount's minimum and we hide a live offer.
  const bundlePoolIds = new Set(byCollection[siteConfig.bundle.collectionHandle ?? ''] ?? []);
  const bundleProbeVariant = (
    bundlePoolIds.size ? products.filter((p) => bundlePoolIds.has(p.id)) : products
  ).find((p) => p.variants[0]?.id)?.variants[0]?.id;

  const bundleDiscountLive = siteConfig.bundle.enabled
    ? await isDiscountApplicable(
        siteConfig.bundle.discount.code,
        bundleProbeVariant,
        siteConfig.bundle.slots
      )
    : false;

  return (
    <main className="relative mx-auto min-h-svh w-full max-w-[520px]">
      <Background />
      <Hero />
      <LinkButtons />
      <ProductCarousel products={products} byCollection={byCollection} error={error} />
      {mock && (
        <p className="px-5 pb-2 text-center text-[11px] text-muted">
          Showing sample products — no catalogue source is configured.
        </p>
      )}
      {source === 'public-json' && process.env.NODE_ENV !== 'production' && (
        <p className="px-5 pb-2 text-center text-[11px] text-muted">
          Live products via the public storefront feed (no Storefront token set).
        </p>
      )}
      <BundleBuilder products={products} byCollection={byCollection} discountLive={bundleDiscountLive} />
      <FlavourQuiz products={products} />
      <EmailCapture />
      <Footer />
      <CartDrawer />
    </main>
  );
}
