'use client';

import Image from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { useCart, cartCount, cartTotal } from '@/lib/cart';
import { cartPermalink, formatMoney } from '@/lib/checkout';
import { track, newEventId, contentsFromLines } from '@/lib/tracking';
import { siteConfig, fill } from '@/lib/config';
import { tap } from '@/lib/haptics';

export default function CartDrawer() {
  const { lines, open, setOpen, setQty, discountCode } = useCart();
  const count = cartCount(lines);
  const total = cartTotal(lines);
  const currency = lines[0]?.currencyCode ?? 'AUD';
  const code =
    discountCode ?? (siteConfig.offer.enabled ? siteConfig.offer.code ?? undefined : undefined);

  async function checkout() {
    if (!lines.length) return;
    tap([12, 24, 12]);
    const url = cartPermalink(lines, code);
    await track('InitiateCheckout', contentsFromLines(lines), newEventId());
    window.location.href = url;
  }

  return (
    <>
      {/* Sticky mini cart */}
      <AnimatePresence>
        {count > 0 && !open && (
          <motion.button
            type="button"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              tap();
              setOpen(true);
            }}
            className="safe-bottom glass fixed inset-x-4 bottom-0 z-30 flex items-center gap-3 rounded-2xl border border-line/15 px-4 py-3.5 shadow-2xl"
          >
            <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-brand px-2 text-[12px] font-bold text-onbrand tabular-nums">
              {count}
            </span>
            <span className="flex-1 text-left text-[14px] font-semibold">
              {siteConfig.copy.cart.miniLabel}
            </span>
            <span className="text-[14px] font-bold tabular-nums">
              {formatMoney(total, currency)}
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Drawer */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 bg-black/60"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Cart"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.4 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 110 || info.velocity.y > 700) setOpen(false);
              }}
              className="safe-bottom fixed inset-x-0 bottom-0 z-50 max-h-[85svh] overflow-y-auto rounded-t-[1.75rem] border-t border-line/10 bg-elevated px-5 pt-3"
            >
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line/20" />
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-[22px] font-bold">
                  {siteConfig.copy.cart.title}
                </h2>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="text-[13px] text-muted"
                >
                  {siteConfig.copy.cart.close}
                </button>
              </div>

              {!lines.length && (
                <p className="py-10 text-center text-muted">{siteConfig.copy.cart.empty}</p>
              )}

              <ul className="space-y-3">
                {lines.map((l) => (
                  <motion.li
                    key={l.variantId}
                    layout
                    exit={{ opacity: 0, x: -20 }}
                    className="flex items-center gap-3 rounded-2xl border border-line/10 p-2.5"
                  >
                    {l.image && (
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-line/5">
                        <Image src={l.image} alt={l.productTitle} fill sizes="56px" className="object-cover" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold leading-tight">
                        {l.productTitle}
                      </p>
                      {l.variantTitle && (
                        <p className="truncate text-[11px] text-muted">{l.variantTitle}</p>
                      )}
                      <p className="mt-0.5 text-[13px] font-bold tabular-nums">
                        {formatMoney(l.price * l.qty, l.currencyCode)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg border border-line/10 p-0.5">
                      <button
                        type="button"
                        aria-label={`Decrease ${l.productTitle}`}
                        onClick={() => {
                          tap();
                          setQty(l.variantId, l.qty - 1);
                        }}
                        className="h-7 w-7 text-muted active:scale-90"
                      >
                        −
                      </button>
                      <span className="w-6 text-center text-[13px] font-bold tabular-nums">
                        {l.qty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase ${l.productTitle}`}
                        onClick={() => {
                          tap();
                          setQty(l.variantId, l.qty + 1);
                        }}
                        className="h-7 w-7 text-muted active:scale-90"
                      >
                        +
                      </button>
                    </div>
                  </motion.li>
                ))}
              </ul>

              {lines.length > 0 && (
                <>
                  <div className="mt-5 flex items-center justify-between text-[15px]">
                    <span className="text-muted">{siteConfig.copy.cart.total}</span>
                    <span className="font-bold tabular-nums">{formatMoney(total, currency)}</span>
                  </div>
                  <p className="mt-1 text-right text-[12px] text-muted">
                    {siteConfig.copy.cart.shippingNote}
                  </p>
                  {code && (
                    <p className="mt-1 text-right text-[12px] font-semibold text-ink">
                      {fill(siteConfig.copy.cart.discountApplied, { code })}
                    </p>
                  )}
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={checkout}
                    className="mt-4 w-full rounded-2xl bg-brand py-4 text-[15px] font-bold text-onbrand shadow-[0_10px_28px_-16px_rgb(var(--ink)/0.65)]"
                  >
                    {siteConfig.copy.cart.checkout}
                  </motion.button>
                  <p className="mt-2 pb-2 text-center text-[11px] text-muted">
                    {siteConfig.copy.cart.secureNote}
                  </p>
                </>
              )}
              <div className="h-3" />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
