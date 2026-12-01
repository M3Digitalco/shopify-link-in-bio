'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { siteConfig } from '@/lib/config';
import { tap } from '@/lib/haptics';

type Status = 'idle' | 'loading' | 'done' | 'error';

export default function EmailCapture() {
  const cfg = siteConfig.email;
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (status === 'loading') return;
    tap();
    setStatus('loading');
    setMessage('');
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        code?: string | null;
      };
      if (res.ok && json.ok) {
        setStatus('done');
        setCode(json.code ?? null);
        setEmail('');
      } else {
        setStatus('error');
        setMessage(json.error ?? 'Something went wrong. Try again.');
      }
    } catch {
      setStatus('error');
      setMessage('Network error. Try again.');
    }
  }

  if (!cfg.enabled) return null;

  return (
    <section className="px-5 py-8">
      <div className="rounded-3xl border border-line/10 bg-elevated/60 p-5 text-center">
        <h2 className="font-display text-[22px] font-bold tracking-tight">{cfg.heading}</h2>
        <p className="mx-auto mt-1.5 max-w-[20rem] text-[13px] leading-snug text-muted">
          {cfg.subheading}
        </p>

        <AnimatePresence mode="wait" initial={false}>
          {status === 'done' ? (
            <motion.p
              key="done"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mt-5 rounded-2xl border border-accent bg-accent/20 px-4 py-4 text-[14px] font-semibold text-ink"
            >
              {code ? siteConfig.copy.email.success : siteConfig.copy.email.successNoCode}
              {code ? (
                <button
                  type="button"
                  onClick={() => {
                    tap();
                    navigator.clipboard?.writeText(code).then(
                      () => {
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1800);
                      },
                      () => {}
                    );
                  }}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-ink/40 bg-elevated px-4 py-3 font-display text-[20px] font-bold tracking-[0.12em] text-ink"
                  aria-label={`Copy discount code ${code}`}
                >
                  {code}
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                    {copied ? 'copied' : 'tap to copy'}
                  </span>
                </button>
              ) : null}
              {code && siteConfig.copy.email.codeNote ? (
                <span className="mt-2 block text-[12px] font-normal text-muted">
                  {siteConfig.copy.email.codeNote}
                </span>
              ) : null}
            </motion.p>
          ) : (
            <motion.form
              key="form"
              onSubmit={submit}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-5 flex gap-2"
            >
              <input
                type="email"
                required
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (status === 'error') setStatus('idle');
                }}
                placeholder={siteConfig.copy.email.placeholder}
                aria-label="Email address"
                className="min-w-0 flex-1 rounded-2xl border border-line/10 bg-line/[0.04] px-4 py-3.5 text-[15px] text-ink outline-none placeholder:text-muted focus:border-brand"
              />
              <motion.button
                type="submit"
                whileTap={{ scale: 0.96 }}
                disabled={status === 'loading'}
                className="shrink-0 rounded-2xl bg-brand px-5 py-3.5 text-[14px] font-bold text-onbrand disabled:opacity-50"
              >
                {status === 'loading' ? '…' : cfg.cta}
              </motion.button>
            </motion.form>
          )}
        </AnimatePresence>

        {status === 'error' && message && (
          <p className="mt-2.5 text-[12px] font-semibold text-ink" role="alert">
            {message}
          </p>
        )}
      </div>
    </section>
  );
}
