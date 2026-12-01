'use client';

import Image from 'next/image';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import type { Product } from '@/lib/shopify';
import { formatMoney } from '@/lib/checkout';
import { siteConfig } from '@/lib/config';
import { tap } from '@/lib/haptics';

/** Subtle 3D tilt that follows the pointer and springs back on release. */
export default function ProductCard({
  product,
  onSelect,
}: {
  product: Product;
  onSelect: (p: Product) => void;
}) {
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rx = useSpring(useTransform(py, [-0.5, 0.5], ['7deg', '-7deg']), {
    stiffness: 180,
    damping: 18,
  });
  const ry = useSpring(useTransform(px, [-0.5, 0.5], ['-7deg', '7deg']), {
    stiffness: 180,
    damping: 18,
  });

  const price = Number(product.price.amount);
  const compareAt = product.compareAtPrice ? Number(product.compareAtPrice.amount) : null;

  return (
    <motion.button
      type="button"
      onClick={() => {
        tap();
        onSelect(product);
      }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        px.set((e.clientX - r.left) / r.width - 0.5);
        py.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => {
        px.set(0);
        py.set(0);
      }}
      whileTap={{ scale: 0.96 }}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      className="group relative w-[62vw] max-w-[260px] shrink-0 snap-center overflow-hidden rounded-3xl border border-line/10 bg-elevated text-left will-change-transform"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-line/5">
        {product.featuredImage ? (
          <Image
            src={product.featuredImage.url}
            alt={product.featuredImage.altText ?? product.title}
            fill
            sizes="(max-width: 480px) 62vw, 260px"
            className="object-cover transition-transform duration-500 group-active:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted">
            No image
          </div>
        )}
        {compareAt && (
          <span className="absolute left-3 top-3 rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold text-black">
            {Math.round((1 - price / compareAt) * 100)}% off
          </span>
        )}
        {!product.availableForSale && (
          <span className="absolute inset-x-0 bottom-0 bg-ink/75 py-1.5 text-center text-[11px] font-semibold uppercase tracking-wide">
            {siteConfig.copy.soldOut}
          </span>
        )}
      </div>

      <div className="space-y-1 p-3.5">
        <h3 className="line-clamp-2 text-[14px] font-semibold leading-tight">{product.title}</h3>
        <div className="flex items-baseline gap-2">
          <span className="text-[15px] font-bold">
            {formatMoney(price, product.price.currencyCode)}
          </span>
          {compareAt && (
            <span className="text-[12px] text-muted line-through">
              {formatMoney(compareAt, product.price.currencyCode)}
            </span>
          )}
        </div>
        <span className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-brand/15 py-2 text-[13px] font-semibold text-brand">
          {siteConfig.copy.chooseOptions}
        </span>
      </div>
    </motion.button>
  );
}
