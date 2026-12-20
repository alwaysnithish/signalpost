'use client';
import { useEffect, useState } from 'react';
import { timeAgo } from '@/lib/time';

// India Standard Time everywhere, so the server and the browser print the same text.
const DAY = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const CLOCK = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
export const stamp = (iso: string) => `${DAY.format(new Date(iso))} · ${CLOCK.format(new Date(iso)).toUpperCase()}`;

// Relative time that keeps itself fresh ("2 minutes ago" becomes "3 minutes ago" without a reload).
// With `full`, the exact date and time are shown first: "20 Dec 2026 · 3:42 PM · 12 minutes ago".
// `lang` is accepted for old call sites but ignored: the interface is always English, only post text is mixed.
export default function TimeAgo({ iso, className, full = false }: { iso: string; lang?: 'en' | 'te'; className?: string; full?: boolean }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const age = Date.now() - new Date(iso).getTime();
    const every = age < 3600_000 ? 15_000 : 60_000;
    const t = setInterval(() => { if (!document.hidden) tick((n) => n + 1); }, every);
    return () => clearInterval(t);
  }, [iso]);
  return (
    <time dateTime={iso} className={className} suppressHydrationWarning title={`${stamp(iso)} IST`}>
      {full ? <>{stamp(iso)} · <span>{timeAgo(iso, 'en')}</span></> : timeAgo(iso, 'en')}
    </time>
  );
}
