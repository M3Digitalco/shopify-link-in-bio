import { siteConfig } from '@/lib/config';

export default function Footer() {
  return (
    <footer className="px-5 pb-28 pt-10 text-center">
      <div className="mb-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        {siteConfig.socials.map((s) => (
          <a
            key={s.href}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[13px] font-medium text-muted transition-colors hover:text-ink"
          >
            {s.label}
          </a>
        ))}
      </div>
      <p className="text-[11px] text-muted">
        © {new Date().getFullYear()} {siteConfig.brand.name}
      </p>
      <p className="mt-1.5 text-[11px] text-muted">
        {siteConfig.footer.creditHref ? (
          <a
            href={siteConfig.footer.creditHref}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-brand"
          >
            {siteConfig.footer.credit}
          </a>
        ) : (
          siteConfig.footer.credit
        )}
      </p>
    </footer>
  );
}
