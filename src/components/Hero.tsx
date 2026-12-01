'use client';

import Image from 'next/image';
import { motion } from 'framer-motion';
import { siteConfig } from '@/lib/config';
import CountdownBar from './CountdownBar';

export default function Hero() {
  const { brand } = siteConfig;

  return (
    <header className="relative px-5 pb-3 pt-6 text-center">
      {brand.logo ? (
        <>
          {/* The logo artwork already contains the wordmark, so the heading is
              kept for screen readers and search engines but not drawn twice. */}
          <h1 className="sr-only">{brand.name}</h1>
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto w-[118px]"
          >
            <Image
              src={brand.logo}
              alt={brand.name}
              width={636}
              height={466}
              priority
              sizes="118px"
              className="h-auto w-full"
            />
          </motion.div>
        </>
      ) : (
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="font-display text-[2.4rem] font-bold leading-[0.95] tracking-tight"
        >
          {brand.name}
        </motion.h1>
      )}

      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.12, duration: 0.45 }}
        className="mx-auto mt-3 max-w-[20rem] text-[14px] leading-snug text-muted"
      >
        {brand.tagline}
      </motion.p>

      <div className="mt-4">
        <CountdownBar />
      </div>
    </header>
  );
}
