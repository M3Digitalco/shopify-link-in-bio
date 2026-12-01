import type { Metadata, Viewport } from 'next';
import './globals.css';
import { siteConfig, brandCssVars, fontFaceCss, fontLinks } from '@/lib/config';
import MetaPixel from '@/components/MetaPixel';

export const metadata: Metadata = {
  title: `${siteConfig.brand.name} — ${siteConfig.brand.tagline}`,
  description: siteConfig.brand.tagline,
  openGraph: {
    title: siteConfig.brand.name,
    description: siteConfig.brand.tagline,
    type: 'website',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: `rgb(${siteConfig.brand.colors.surface.split(' ').join(',')})`,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const faceCss = fontFaceCss();
  const { hrefs, preload } = fontLinks();

  return (
    <html lang="en" style={brandCssVars() as React.CSSProperties}>
      <head>
        {/* The display face is used above the fold, so fetch it early. */}
        {preload && (
          <link rel="preload" href={preload} as="font" type="font/woff2" crossOrigin="" />
        )}
        {hrefs.length > 0 && (
          <>
            <link rel="preconnect" href="https://fonts.googleapis.com" />
            <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
            {hrefs.map((href) => (
              <link key={href} href={href} rel="stylesheet" />
            ))}
          </>
        )}
        {faceCss && <style dangerouslySetInnerHTML={{ __html: faceCss }} />}
      </head>
      <body className="font-body antialiased">
        <MetaPixel />
        {children}
      </body>
    </html>
  );
}
