'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import type { Product, Variant } from '@/lib/shopify';
import { formatMoney, type CartLine } from '@/lib/checkout';
import { useCart } from '@/lib/cart';
import { siteConfig } from '@/lib/config';
import { track, newEventId } from '@/lib/tracking';
import { tap } from '@/lib/haptics';

export default function QuickAddSheet({
  product,
  onClose,
}: {
  product: Product | null;
  onClose: () => void;
}) {
  const add = useCart((s) => s.add);
  const setOpen = useCart((s) => s.setOpen);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);

  const variants = product?.variants ?? [];
  const variant: Variant | undefined = useMemo(
    () => variants.find((v) => v.id === variantId) ?? variants.find((v) => v.availableForSale) ?? variants[0],
    [variants, variantId]
  );

  useEffect(() => {
    if (!product) return;
    setVariantId(null);
    setQty(1);
    const first = product.variants.find((v) => v.availableForSale) ?? product.variants[0];
    if (first) {
      void track('ViewContent', {
        content_type: 'product',
        content_ids: [first.numericId],
        content_name: product.title,
        value: Number(first.price.amount),
        currency: first.price.currencyCode,
      });
    }
  }, [product]);

  // Lock the page behind the sheet so iOS doesn't scroll it instead.
  useEffect(() => {
    if (!product) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [product]);

  function handleAdd() {
    if (!product || !variant) return;
    tap([10, 30, 10]);
    const line: CartLine = {
      variantId: variant.id,
      numericId: variant.numericId,
      productId: product.id,
      productTitle: product.title,
      variantTitle: variant.title === 'Default Title' ? '' : variant.title,
      image: variant.image?.url ?? product.featuredImage?.url ?? null,
      price: Number(variant.price.amount),
      currencyCode: variant.price.currencyCode,
      qty,
    };
    add(line);
    void track(
      'AddToCart',
      {
        content_type: 'product_variant',
        content_ids: [variant.numericId],
        content_name: product.title,
        contents: [{ id: variant.numericId, quantity: qty, item_price: line.price }],
        value: Number((line.price * qty).toFixed(2)),
        currency: line.currencyCode,
      },
      newEventId()
    );
    onClose();
    setOpen(true);
  }

  const singleDefault = variants.length === 1 && variants[0].title === 'Default Title';

  return (
    <AnimatePresence>
      {product && (
        <>
          <motion.div
            key="scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/60"
          />
          <motion.div
            key="sheet"
            role="dialog"
            aria-modal="true"
            aria-label={`Add ${product.title} to cart`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.4 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 700) onClose();
            }}
            className="safe-bottom fixed inset-x-0 bottom-0 z-50 max-h-[88svh] overflow-y-auto rounded-t-[1.75rem] border-t border-line/10 bg-elevated px-5 pt-3"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line/20" />

            <div className="flex gap-3.5">
              {(variant?.image?.url ?? product.featuredImage?.url) && (
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-line/5">
                  <Image
                    src={(variant?.image?.url ?? product.featuredImage!.url) as string}
                    alt={product.title}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="text-[17px] font-bold leading-tight">{product.title}</h2>
                {variant && (
                  <p className="mt-1 text-[15px] font-semibold text-brand">
                    {formatMoney(Number(variant.price.amount), variant.price.currencyCode)}
                  </p>
                )}
                {product.description && (
                  <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-muted">
                    {product.description}
                  </p>
                )}
              </div>
            </div>

            {!singleDefault && (
              <div className="mt-5">
                <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">
                  {siteConfig.copy.sheet.options}
                </p>
                <div className="flex flex-wrap gap-2">
                  {variants.map((v) => {
                    const active = v.id === variant?.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={!v.availableForSale}
                        onClick={() => {
                          tap();
                          setVariantId(v.id);
                        }}
                        className={[
                          'rounded-xl border px-3.5 py-2 text-[13px] font-medium transition-all active:scale-95',
                          active
                            ? 'border-brand bg-brand/20 text-ink'
                            : 'border-line/10 text-muted hover:border-line/25',
                          !v.availableForSale && 'cursor-not-allowed line-through opacity-40',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {v.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-5 flex items-center justify-between">
              <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">
                {siteConfig.copy.sheet.quantity}
              </span>
              <div className="flex items-center gap-1 rounded-xl border border-line/10 p-1">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => {
                    tap();
                    setQty((q) => Math.max(1, q - 1));
                  }}
                  className="h-9 w-9 rounded-lg text-lg font-bold text-muted active:scale-90"
                >
                  −
                </button>
                <span className="w-8 text-center text-[15px] font-bold tabular-nums">{qty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => {
                    tap();
                    setQty((q) => Math.min(99, q + 1));
                  }}
                  className="h-9 w-9 rounded-lg text-lg font-bold text-muted active:scale-90"
                >
                  +
                </button>
              </div>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={!variant?.availableForSale}
              onClick={handleAdd}
              className="mt-5 w-full rounded-2xl bg-brand py-4 text-[15px] font-bold text-onbrand shadow-[0_10px_28px_-16px_rgb(var(--ink)/0.65)] disabled:opacity-40"
            >
              {variant?.availableForSale
                ? `${siteConfig.copy.sheet.addToCart} · ${formatMoney(
                    Number(variant.price.amount) * qty,
                    variant.price.currencyCode
                  )}`
                : siteConfig.copy.sheet.soldOut}
            </motion.button>
            <div className="h-3" />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
