'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { siteConfig } from '@/lib/config';

function remaining(endsAt: string) {
  const ms = new Date(endsAt).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const s = Math.floor(ms / 1000);
  return {
    d: Math.floor(s / 86400),
    h: Math.floor((s % 86400) / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60,
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

export default function CountdownBar() {
  const offer = siteConfig.offer;
  const [left, setLeft] = useState<ReturnType<typeof remaining>>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (!offer.enabled) return;
    setMounted(true);
    if (!offer.endsAt) return;
    setLeft(remaining(offer.endsAt));
    const id = setInterval(() => setLeft(remaining(offer.endsAt!)), 1000);
    return () => clearInterval(id);
  }, [offer.enabled, offer.endsAt]);

  const counting = Boolean(offer.endsAt) && Boolean(left);

  // Rendered only after mount: the server and the client would otherwise
  // disagree about the clock.
  // A dated offer disappears once it expires; an undated one is a standing
  // promise (free shipping) and simply has no clock.
  if (!offer.enabled || !mounted) return null;
  if (offer.endsAt && !left) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="mx-auto mb-2 flex w-full items-center justify-center gap-x-2 overflow-hidden rounded-2xl border border-accent bg-accent/20 px-3 py-2.5 uppercase"
      // The announcement is a fixed string that must not wrap, so it scales
      // with the viewport instead of breaking to a second line on narrow phones.
      style={{ fontSize: 'clamp(8.5px, 2.75vw, 12px)', letterSpacing: '0.05em' }}
    >
      {counting && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink" />}
      <span className="whitespace-nowrap font-semibold text-ink">{offer.label}</span>
      {counting && left && (
        <>
          <span className="text-muted">·</span>
          <span className="tabular-nums text-ink/90">
            {left.d > 0 && `${left.d}d `}
            {pad(left.h)}:{pad(left.m)}:{pad(left.s)}
          </span>
        </>
      )}
    </motion.div>
  );
}
