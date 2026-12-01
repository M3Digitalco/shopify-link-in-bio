'use client';

import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Product } from '@/lib/shopify';
import { siteConfig, fill } from '@/lib/config';
import { tap } from '@/lib/haptics';
import ProductCard from './ProductCard';
import QuickAddSheet from './QuickAddSheet';

export default function ProductCarousel({
  products,
  byCollection,
  error,
}: {
  products: Product[];
  byCollection: Record<string, string[]>;
  error?: string;
}) {
  const [active, setActive] = useState(siteConfig.collections[0]?.id ?? 'all');
  const [selected, setSelected] = useState<Product | null>(null);

  const chips = siteConfig.collections.filter(
    (c) => c.handle === null || (byCollection[c.handle]?.length ?? 0) > 0
  );

  const visible = useMemo(() => {
    const chip = chips.find((c) => c.id === active);
    if (!chip?.handle) return products;
    const ids = new Set(byCollection[chip.handle] ?? []);
    return products.filter((p) => ids.has(p.id));
  }, [active, chips, products, byCollection]);

  if (error) {
    return (
      <section className="px-5 py-8">
        <p className="rounded-2xl border border-line/10 bg-elevated p-4 text-[13px] text-muted">
          {siteConfig.copy.catalogueUnavailable}
        </p>
      </section>
    );
  }

  if (!products.length) return null;

  return (
    <section className="py-8">
      <div className="mb-4 flex items-end justify-between px-5">
        <h2 className="font-display text-[22px] font-bold tracking-tight">
          {siteConfig.copy.shopHeading}
        </h2>
        <span className="text-[12px] text-muted">
          {fill(siteConfig.copy.productCount, { n: visible.length })}
        </span>
      </div>

      {chips.length > 1 && (
        <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto px-5 pb-1">
          {chips.map((c) => {
            const on = c.id === active;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  tap();
                  setActive(c.id);
                }}
                className="relative shrink-0 rounded-full px-4 py-2 text-[13px] font-semibold transition-colors"
              >
                {on && (
                  <motion.span
                    layoutId="chip-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-brand"
                  />
                )}
                <span className={`relative ${on ? 'text-onbrand' : 'text-muted'}`}>{c.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-5 pb-2 [perspective:1000px]">
        <AnimatePresence mode="popLayout" initial={false}>
          {visible.map((p) => (
            <motion.div
              key={p.id}
              layout
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="flex snap-center"
            >
              <ProductCard product={p} onSelect={setSelected} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <QuickAddSheet product={selected} onClose={() => setSelected(null)} />
    </section>
  );
}
