'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Breaking } from '@/lib/breaking';
import TimeAgo from './TimeAgo';

// Full-width alert above the header. Checks for a new alert every minute; a reader can dismiss one alert (a newer one shows again).
export default function BreakingBar({ initial }: { initial: Breaking | null }) {
  const [b, setB] = useState(initial);
  const [gone, setGone] = useState<number | null>(null);
  useEffect(() => {
    try { const d = Number(localStorage.getItem('sp_brk') ?? 0); if (d) setGone(d); } catch {}
    const pull = () => { if (!document.hidden) fetch('/api/breaking', { cache: 'no-store' }).then((r) => r.json()).then((j) => setB(j.breaking ?? null)).catch(() => {}); };
    const t = setInterval(pull, 60000);
    document.addEventListener('visibilitychange', pull);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', pull); };
  }, []);
  if (!b || gone === b.id) return null;
  const close = () => { try { localStorage.setItem('sp_brk', String(b.id)); } catch {} setGone(b.id); };
  const body = <><span className="mr-2 rounded bg-white px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--er)]">Breaking</span><span className="font-semibold">{b.text}</span></>;
  return (
    <div role="alert" className="bg-[var(--er)] text-white" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="mx-auto flex max-w-[1320px] items-center gap-3 px-4 py-2 text-sm">
        <p className="min-w-0 flex-1 leading-snug">
          {b.href ? <Link href={b.href} className="hover:underline">{body} <span aria-hidden="true">›</span></Link> : body}
          <TimeAgo iso={b.created_at} className="ml-2 text-xs opacity-80" />
        </p>
        <button type="button" onClick={close} aria-label="Dismiss alert" className="grid h-8 w-8 flex-none place-items-center rounded hover:bg-white/15">✕</button>
      </div>
    </div>
  );
}
