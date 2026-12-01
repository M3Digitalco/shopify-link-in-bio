'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import type { Product } from '@/lib/shopify';
import { siteConfig, fill } from '@/lib/config';
import { useCart } from '@/lib/cart';
import { formatMoney, type CartLine } from '@/lib/checkout';
import { track, newEventId } from '@/lib/tracking';
import { tap } from '@/lib/haptics';

/** A chosen slot holds the product plus the variant that will actually be sold. */
interface Pick {
  product: Product;
  variantId: string;
}

function defaultVariant(p: Product) {
  return p.variants.find((v) => v.availableForSale) ?? p.variants[0];
}

export default function BundleBuilder({
  products,
  byCollection,
  discountLive,
}: {
  products: Product[];
  byCollection: Record<string, string[]>;
  /** Shopify confirmed the bundle code applies. False hides every price claim. */
  discountLive: boolean;
}) {
  const cfg = siteConfig.bundle;
  const add = useCart((s) => s.add);
  const setOpen = useCart((s) => s.setOpen);
  const setDiscount = useCart((s) => s.setDiscount);
  const [picks, setPicks] = useState<Pick[]>([]);

  const pool = useMemo(() => {
    if (!cfg.collectionHandle) return products;
    const ids = new Set(byCollection[cfg.collectionHandle] ?? []);
    const scoped = products.filter((p) => ids.has(p.id));
    return scoped.length ? scoped : products;
  }, [cfg.collectionHandle, products, byCollection]);

  const selectable = pool.filter((p) => p.availableForSale && p.variants.length > 0);
  const full = picks.length >= cfg.slots;

  const subtotal = picks.reduce((v, pick) => {
    const variant = pick.product.variants.find((x) => x.id === pick.variantId);
    return v + Number(variant?.price.amount ?? 0);
  }, 0);
  const discounted = discountLive ? subtotal * (1 - cfg.discount.percentOff / 100) : subtotal;
  const currency = picks[0]?.product.price.currencyCode ?? products[0]?.price.currencyCode ?? 'AUD';

  function toggle(product: Product) {
    tap();
    const variant = defaultVariant(product);
    if (!variant) return;
    setPicks((cur) => {
      const i = cur.findIndex((p) => p.product.id === product.id);
      if (i !== -1) return cur.filter((_, n) => n !== i);
      if (cur.length >= cfg.slots) return cur;
      return [...cur, { product, variantId: variant.id }];
    });
  }

  function addBundle() {
    if (!full) return;
    tap([10, 30, 10]);
    const lines: CartLine[] = [];
    for (const pick of picks) {
      const variant = pick.product.variants.find((x) => x.id === pick.variantId);
      if (!variant) continue;
      const line: CartLine = {
        variantId: variant.id,
        numericId: variant.numericId,
        productId: pick.product.id,
        productTitle: pick.product.title,
        variantTitle: variant.title === 'Default Title' ? '' : variant.title,
        image: variant.image?.url ?? pick.product.featuredImage?.url ?? null,
        price: Number(variant.price.amount),
        currencyCode: variant.price.currencyCode,
        qty: 1,
      };
      add(line);
      lines.push(line);
    }
    // The bundle code wins over any sitewide offer while a bundle is in the cart.
    if (discountLive) setDiscount(cfg.discount.code);
    void track(
      'AddToCart',
      {
        content_type: 'product_variant',
        content_ids: lines.map((l) => l.numericId),
        content_name: cfg.title,
        contents: lines.map((l) => ({ id: l.numericId, quantity: 1, item_price: l.price })),
        value: Number(discounted.toFixed(2)),
        currency,
      },
      newEventId()
    );
    setPicks([]);
    setOpen(true);
  }

  if (!cfg.enabled || selectable.length < cfg.slots) return null;

  return (
    <section className="px-5 py-8">
      <div className="rounded-3xl border border-line/10 bg-elevated/60 p-5">
        <div className="mb-1 flex items-center gap-2">
          <h2 className="font-display text-[22px] font-bold tracking-tight">{cfg.title}</h2>
          {discountLive ? (
            <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-black">
              −{cfg.discount.percentOff}%
            </span>
          ) : null}
        </div>
        <p className="mb-4 text-[13px] text-muted">
          {discountLive
            ? fill(siteConfig.copy.bundle.intro, { slots: cfg.slots })
            : fill(siteConfig.copy.bundle.introNoDiscount, { slots: cfg.slots })}
        </p>

        {/* Slots */}
        <div
          className="mb-5 grid gap-2.5"
          style={{ gridTemplateColumns: `repeat(${cfg.slots}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cfg.slots }).map((_, i) => {
            const pick = picks[i];
            return (
              <motion.div
                key={i}
                layout
                className={[
                  'relative aspect-square overflow-hidden rounded-2xl border transition-colors',
                  pick ? 'border-brand' : 'border-dashed border-line/15 bg-line/[0.03]',
                ].join(' ')}
              >
                <AnimatePresence mode="popLayout">
                  {pick ? (
                    <motion.button
                      key={pick.product.id}
                      type="button"
                      aria-label={`Remove ${pick.product.title} from bundle`}
                      onClick={() => toggle(pick.product)}
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.6, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                      className="absolute inset-0"
                    >
                      {pick.product.featuredImage && (
                        <Image
                          src={pick.product.featuredImage.url}
                          alt={pick.product.title}
                          fill
                          sizes="120px"
                          className="object-cover"
                        />
                      )}
                      <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-onbrand shadow-md ring-1 ring-white/70">
                        <svg viewBox="0 0 14 14" aria-hidden className="h-3 w-3">
                          <path
                            d="M3 3l8 8M11 3l-8 8"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                        </svg>
                      </span>
                    </motion.button>
                  ) : (
                    <motion.span
                      key="empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="absolute inset-0 flex items-center justify-center text-[20px] font-light text-muted"
                    >
                      {i + 1}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>

        {/* Pool */}
        <div className="no-scrollbar -mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1">
          {selectable.map((p) => {
            const chosen = picks.some((x) => x.product.id === p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggle(p)}
                disabled={!chosen && full}
                className={[
                  'flex w-[5.5rem] shrink-0 flex-col items-center gap-1.5 rounded-2xl border p-2 text-center transition-all active:scale-95',
                  chosen ? 'border-brand bg-brand/15' : 'border-line/10',
                  !chosen && full && 'opacity-35',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <span className="relative h-14 w-14 overflow-hidden rounded-xl bg-line/5">
                  {p.featuredImage && (
                    <Image
                      src={p.featuredImage.url}
                      alt={p.title}
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  )}
                </span>
                <span className="line-clamp-2 text-[11px] font-medium leading-tight">
                  {p.title}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-end justify-between">
          <div>
            <p className="text-[12px] text-muted">
              {fill(siteConfig.copy.bundle.picked, { n: picks.length, slots: cfg.slots })}
            </p>
            {/* An empty bundle showing "$0" reads as broken, so the price
                only appears once there is something to price. */}
            {picks.length > 0 && discountLive ? (
              <p className="flex items-baseline gap-2">
                <motion.span
                  key={discounted}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="font-display text-[22px] font-bold tabular-nums"
                >
                  {formatMoney(discounted, currency)}
                </motion.span>
                <span className="text-[13px] text-muted line-through tabular-nums">
                  {formatMoney(subtotal, currency)}
                </span>
              </p>
            ) : picks.length > 0 ? (
              <p className="font-display text-[22px] font-bold tabular-nums">
                {formatMoney(subtotal, currency)}
              </p>
            ) : (
              <p className="text-[14px] font-semibold">
                {discountLive
                  ? fill(siteConfig.copy.bundle.save, {
                      percent: cfg.discount.percentOff,
                      slots: cfg.slots,
                    })
                  : fill(siteConfig.copy.bundle.pickAny, { slots: cfg.slots })}
              </p>
            )}
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={!full}
            onClick={addBundle}
            className="rounded-2xl bg-brand px-5 py-3.5 text-[14px] font-bold text-onbrand shadow-[0_10px_28px_-16px_rgb(var(--ink)/0.65)] disabled:opacity-35"
          >
            {full
              ? siteConfig.copy.bundle.add
              : fill(siteConfig.copy.bundle.pickMore, { n: cfg.slots - picks.length })}
          </motion.button>
        </div>
      </div>
    </section>
  );
}
