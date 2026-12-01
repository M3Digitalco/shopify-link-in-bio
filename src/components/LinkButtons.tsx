'use client';

import { motion } from 'framer-motion';
import { siteConfig } from '@/lib/config';
import { withUtm } from '@/lib/utm';
import { tap } from '@/lib/haptics';

const ICONS: Record<string, string> = {
  bag: 'M6 7V6a4 4 0 1 1 8 0v1h2.2a1 1 0 0 1 1 .9l1 10a2 2 0 0 1-2 2.1H3.8a2 2 0 0 1-2-2.1l1-10a1 1 0 0 1 1-.9H6Zm2 0h4V6a2 2 0 1 0-4 0v1Z',
  spark: 'M10 1.5 12 7l5.5 2-5.5 2-2 5.5L8 11l-5.5-2L8 7l2-5.5Z',
  instagram:
    'M10 2.7c2.4 0 2.7 0 3.6.05 2.5.1 3.6 1.3 3.7 3.7.05.9.05 1.2.05 3.55s0 2.6-.05 3.55c-.1 2.4-1.2 3.6-3.7 3.7-.9.05-1.2.05-3.6.05s-2.7 0-3.6-.05c-2.5-.1-3.6-1.3-3.7-3.7C2.65 12.6 2.65 12.3 2.65 10s0-2.65.05-3.55c.1-2.4 1.2-3.6 3.7-3.7.9-.05 1.2-.05 3.6-.05Zm0 3.5a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Zm0 6.27a2.47 2.47 0 1 1 0-4.94 2.47 2.47 0 0 1 0 4.94Zm4.84-6.42a.89.89 0 1 1-1.78 0 .89.89 0 0 1 1.78 0Z',
  pin: 'M10 1.8a5.8 5.8 0 0 0-5.8 5.8c0 4.2 5.1 10 5.3 10.2a.7.7 0 0 0 1 0c.2-.2 5.3-6 5.3-10.2A5.8 5.8 0 0 0 10 1.8Zm0 8a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4Z',
};

export default function LinkButtons() {
  return (
    <nav className="space-y-2.5 px-5">
      {siteConfig.links.map((link, i) => {
        const primary = link.style === 'primary';
        return (
          <motion.a
            key={link.id}
            href={withUtm(link.href, { utm_content: link.id })}
            target="_blank"
            rel="noopener noreferrer"
            onPointerDown={() => tap()}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16 + i * 0.05, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            whileTap={{ scale: 0.97 }}
            whileHover={{ y: -2 }}
            className={[
              'group flex items-center gap-3 rounded-2xl px-4 py-3 text-left transition-colors',
              primary
                ? 'bg-brand text-onbrand shadow-[0_10px_28px_-16px_rgb(var(--ink)/0.65)]'
                : 'glass border border-line/10 text-ink hover:border-line/20',
            ].join(' ')}
          >
            {link.icon && ICONS[link.icon] && (
              <svg
                viewBox="0 0 20 20"
                aria-hidden
                className={`h-5 w-5 shrink-0 ${primary ? 'fill-onbrand' : 'fill-brand'}`}
              >
                <path d={ICONS[link.icon]} />
              </svg>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold leading-tight">
                {link.label}
              </span>
              {link.sublabel && (
                <span
                  className={`mt-0.5 block truncate text-[12px] ${
                    primary ? 'text-onbrand/70' : 'text-muted'
                  }`}
                >
                  {link.sublabel}
                </span>
              )}
            </span>
            <svg
              viewBox="0 0 20 20"
              aria-hidden
              className={`h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 ${
                primary ? 'fill-onbrand/80' : 'fill-muted'
              }`}
            >
              <path d="M7.3 4.3 13 10l-5.7 5.7-1.4-1.4L10.2 10 5.9 5.7l1.4-1.4Z" />
            </svg>
          </motion.a>
        );
      })}
    </nav>
  );
}
