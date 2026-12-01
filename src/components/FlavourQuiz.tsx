'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import type { Product } from '@/lib/shopify';
import { siteConfig } from '@/lib/config';
import { useCart } from '@/lib/cart';
import { formatMoney, type CartLine } from '@/lib/checkout';
import { track, newEventId } from '@/lib/tracking';
import { tap } from '@/lib/haptics';

/**
 * Scores every product against the tags the answers accumulated. Products carry
 * Shopify tags; a tie or a total miss falls back to the first available product
 * so the quiz always ends on something addable.
 */
interface Signal {
  value: string;
  weight: number;
}

function tally(signals: Signal[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of signals) {
    const key = s.value.toLowerCase();
    out.set(key, (out.get(key) ?? 0) + s.weight);
  }
  return out;
}

function recommend(products: Product[], tags: Signal[], handles: Signal[]): Product | null {
  const available = products.filter((p) => p.availableForSale && p.variants.length);
  if (!available.length) return null;

  const tagWeight = tally(tags);
  const handleWeight = tally(handles);

  let best = available[0];
  let bestScore = -1;
  for (const p of available) {
    const lower = p.tags.map((t) => t.toLowerCase());
    let score = 0;
    for (const [tag, n] of tagWeight) if (lower.includes(tag)) score += n;
    // A named handle is a deliberate choice by whoever wrote the config, so it
    // outweighs an incidental tag match.
    score += (handleWeight.get(p.handle.toLowerCase()) ?? 0) * 10;
    if (score > bestScore) {
      best = p;
      bestScore = score;
    }
  }
  return best;
}

export default function FlavourQuiz({ products }: { products: Product[] }) {
  const cfg = siteConfig.quiz;
  const add = useCart((s) => s.add);
  const setOpen = useCart((s) => s.setOpen);
  const [step, setStep] = useState(0);
  const [tags, setTags] = useState<Signal[]>([]);
  const [handles, setHandles] = useState<Signal[]>([]);

  const questions = cfg.questions;
  const done = step >= questions.length;
  const result = useMemo(
    () => (done ? recommend(products, tags, handles) : null),
    [done, products, tags, handles]
  );

  function answer(option: { tags?: string[]; handles?: string[] }, weight: number) {
    tap();
    setTags((t) => [...t, ...(option.tags ?? []).map((value) => ({ value, weight }))]);
    setHandles((h) => [...h, ...(option.handles ?? []).map((value) => ({ value, weight }))]);
    setStep((s) => s + 1);
  }

  function restart() {
    tap();
    setTags([]);
    setHandles([]);
    setStep(0);
  }

  function addResult() {
    if (!result) return;
    const variant = result.variants.find((v) => v.availableForSale) ?? result.variants[0];
    if (!variant) return;
    tap([10, 30, 10]);
    const line: CartLine = {
      variantId: variant.id,
      numericId: variant.numericId,
      productId: result.id,
      productTitle: result.title,
      variantTitle: variant.title === 'Default Title' ? '' : variant.title,
      image: variant.image?.url ?? result.featuredImage?.url ?? null,
      price: Number(variant.price.amount),
      currencyCode: variant.price.currencyCode,
      qty: 1,
    };
    add(line);
    void track(
      'AddToCart',
      {
        content_type: 'product_variant',
        content_ids: [variant.numericId],
        content_name: result.title,
        contents: [{ id: variant.numericId, quantity: 1, item_price: line.price }],
        value: line.price,
        currency: line.currencyCode,
      },
      newEventId()
    );
    setOpen(true);
  }

  if (!cfg.enabled || !questions.length || !products.length) return null;

  const q = questions[Math.min(step, questions.length - 1)];
  const progress = Math.min(step / questions.length, 1);

  return (
    <section className="px-5 py-8">
      <div className="overflow-hidden rounded-3xl border border-line/10 bg-elevated/60 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-[22px] font-bold tracking-tight">{cfg.title}</h2>
          <span className="text-[12px] text-muted tabular-nums">
            {done ? siteConfig.copy.quiz.done : `${step + 1}/${questions.length}`}
          </span>
        </div>

        <div className="mb-5 h-1 w-full overflow-hidden rounded-full bg-line/10">
          <motion.div
            className="h-full rounded-full bg-brand"
            animate={{ width: `${progress * 100}%` }}
            transition={{ type: 'spring', stiffness: 220, damping: 28 }}
          />
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {!done ? (
            <motion.div
              key={q.id}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="mb-3.5 text-[16px] font-semibold">{q.prompt}</p>
              <div className="space-y-2.5">
                {q.options.map((o) => (
                  <motion.button
                    key={o.label}
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => answer(o, q.weight ?? 1)}
                    className="flex w-full items-center justify-between rounded-2xl border border-line/10 px-4 py-3.5 text-left text-[14px] font-medium transition-colors hover:border-brand/60"
                  >
                    {o.label}
                    <svg viewBox="0 0 20 20" aria-hidden className="h-4 w-4 fill-muted">
                      <path d="M7.3 4.3 13 10l-5.7 5.7-1.4-1.4L10.2 10 5.9 5.7l1.4-1.4Z" />
                    </svg>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="result"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            >
              {result ? (
                <>
                  <p className="mb-3 text-[13px] text-muted">{siteConfig.copy.quiz.match}</p>
                  <div className="flex gap-3.5">
                    {result.featuredImage && (
                      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-line/5">
                        <Image
                          src={result.featuredImage.url}
                          alt={result.title}
                          fill
                          sizes="96px"
                          className="object-cover"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[17px] font-bold leading-tight">{result.title}</h3>
                      <p className="mt-1 text-[15px] font-semibold text-brand">
                        {formatMoney(Number(result.price.amount), result.price.currencyCode)}
                      </p>
                      {result.description && (
                        <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-muted">
                          {result.description}
                        </p>
                      )}
                    </div>
                  </div>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={addResult}
                    className="mt-4 w-full rounded-2xl bg-brand py-3.5 text-[14px] font-bold text-onbrand shadow-[0_10px_28px_-16px_rgb(var(--ink)/0.65)]"
                  >
                    {siteConfig.copy.quiz.addToCart}
                  </motion.button>
                </>
              ) : (
                <p className="text-[14px] text-muted">{siteConfig.copy.quiz.noMatch}</p>
              )}
              <button
                type="button"
                onClick={restart}
                className="mt-3 w-full py-2 text-[13px] font-medium text-muted"
              >
                {siteConfig.copy.quiz.restart}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
