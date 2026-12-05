'use client';
import { useEffect } from 'react';

// Sends a view (and a "read" at 60% scroll). Without consent: anonymous event only, no visitor id, server stores no IP.
export default function Track({ articleId }: { articleId: string }) {
  useEffect(() => {
    let consent = false, vid: string | undefined;
    try {
      consent = localStorage.getItem('sp_consent') === 'accepted';
      if (consent) { vid = localStorage.getItem('sp_vid') ?? crypto.randomUUID(); localStorage.setItem('sp_vid', vid); }
    } catch {}
    const send = (kind: 'view' | 'read') =>
      fetch('/api/events', { method: 'POST', headers: { 'content-type': 'application/json' }, keepalive: true,
        body: JSON.stringify({ kind, article: articleId, consent, visitor: vid, ref: document.referrer }) }).catch(() => {});
    // One view per browser session per story per 30 minutes: dev double-effects, reloads and back/forward don't recount.
    const key = `sp_v_${articleId}`;
    let fresh = true;
    try { const t = Number(sessionStorage.getItem(key) ?? 0); if (Date.now() - t < 30 * 60 * 1000) fresh = false; else sessionStorage.setItem(key, String(Date.now())); } catch {}
    if (fresh) send('view');
    let done = false;
    const onScroll = () => {
      if (done) return;
      const h = document.documentElement;
      if ((h.scrollTop + innerHeight) / h.scrollHeight > 0.6) { done = true; send('read'); removeEventListener('scroll', onScroll); }
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, [articleId]);
  return null;
}
