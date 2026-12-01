'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { siteConfig } from '@/lib/config';

/**
 * Two slow-drifting colour blobs behind the hero. GPU transforms only — no
 * layout work per frame, which keeps it at 60fps in the IG webview.
 */
export default function Background() {
  const reduce = useReducedMotion();
  if (siteConfig.brand.background === 'none') return null;

  const drift = reduce
    ? {}
    : {
        animate: { x: [0, 30, -20, 0], y: [0, -25, 15, 0], scale: [1, 1.08, 0.96, 1] },
        transition: { duration: 18, repeat: Infinity, ease: 'easeInOut' as const },
      };

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <motion.div
        {...drift}
        className="absolute -top-28 -left-24 h-[22rem] w-[22rem] rounded-full blur-3xl will-change-transform"
        style={{ background: 'rgb(var(--accent) / 0.55)' }}
      />
      <motion.div
        {...(reduce
          ? {}
          : {
              animate: { x: [0, -35, 20, 0], y: [0, 20, -18, 0], scale: [1, 0.94, 1.1, 1] },
              transition: { duration: 22, repeat: Infinity, ease: 'easeInOut' as const },
            })}
        className="absolute -right-24 top-40 h-[20rem] w-[20rem] rounded-full blur-3xl will-change-transform"
        style={{ background: 'rgb(var(--accent) / 0.30)' }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 70% at 50% 0%, transparent 0%, rgb(var(--surface) / 0.7) 55%, rgb(var(--surface)) 100%)',
        }}
      />
    </div>
  );
}
