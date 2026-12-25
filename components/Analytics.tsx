'use client';
import { useEffect } from 'react';
import type { Integrations } from '@/lib/integrationFields';

// Loads the analytics tools an admin connected under Admin > Integrations. With "wait for permission" on, nothing loads until the reader accepts.
// Every id was validated on save, so only fixed script addresses of the services themselves are ever used.
export default function Analytics({ cfg }: { cfg: Pick<Integrations, 'ga4' | 'gtm' | 'meta_pixel' | 'clarity' | 'consent'> }) {
  useEffect(() => {
    let done = false;
    const add = (src: string, id: string) => { const s = document.createElement('script'); s.async = true; s.src = src; s.dataset.integration = id; document.head.appendChild(s); };
    const run = () => {
      if (done) return; done = true;
      const w = window as unknown as Record<string, unknown> & { dataLayer?: unknown[] };
      if (cfg.ga4) {
        w.dataLayer = w.dataLayer || [];
        const gtag = (...a: unknown[]) => (w.dataLayer as unknown[]).push(a);
        gtag('js', new Date()); gtag('config', cfg.ga4);
        add(`https://www.googletagmanager.com/gtag/js?id=${cfg.ga4}`, 'ga4');
      }
      if (cfg.gtm) { w.dataLayer = w.dataLayer || []; (w.dataLayer as unknown[]).push({ 'gtm.start': Date.now(), event: 'gtm.js' }); add(`https://www.googletagmanager.com/gtm.js?id=${cfg.gtm}`, 'gtm'); }
      if (cfg.clarity) add(`https://www.clarity.ms/tag/${cfg.clarity}`, 'clarity');
      if (cfg.meta_pixel) {
        const fbq: any = function (...a: unknown[]) { (fbq.q = fbq.q || []).push(a); }; // eslint-disable-line @typescript-eslint/no-explicit-any
        w.fbq = fbq; fbq('init', cfg.meta_pixel); fbq('track', 'PageView');
        add('https://connect.facebook.net/en_US/fbevents.js', 'meta_pixel');
      }
    };
    const ok = () => { try { return localStorage.getItem('sp_consent') === 'accepted'; } catch { return false; } };
    if (ok()) { run(); return; }
    const on = () => { if (ok()) run(); };
    window.addEventListener('sp:consent', on);
    return () => window.removeEventListener('sp:consent', on);
  }, [cfg]);
  return null;
}
