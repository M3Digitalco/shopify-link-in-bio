'use client';

import Script from 'next/script';
import { useEffect, useRef } from 'react';
import { trackPixel, trackCapi, newEventId } from '@/lib/tracking';

const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

export default function MetaPixel() {
  // One id shared by the browser Pixel and the server CAPI call, so Meta
  // deduplicates the two PageViews.
  const eventId = useRef(newEventId());
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    // The Pixel half is fired from the script's onReady below, so it cannot
    // run before fbq exists — and so it cannot double-fire with this one.
    void trackCapi('PageView', {}, eventId.current);
  }, []);

  if (!PIXEL_ID) return null;

  return (
    <Script
      id="meta-pixel"
      strategy="afterInteractive"
      onReady={() => trackPixel('PageView', {}, eventId.current)}
    >
      {`!function(f,b,e,v,n,t,s)
      {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
      n.callMethod.apply(n,arguments):n.queue.push(arguments)};
      if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
      n.queue=[];t=b.createElement(e);t.async=!0;
      t.src=v;s=b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t,s)}(window,document,'script',
      'https://connect.facebook.net/en_US/fbevents.js');
      fbq('init', '${PIXEL_ID}');`}
    </Script>
  );
}
