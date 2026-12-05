'use client';
import { useEffect, useState } from 'react';
import { timeAgo } from '@/lib/time';

// Relative time that keeps itself fresh ("2 minutes ago" becomes "3 minutes ago" without a reload).
export default function TimeAgo({ iso, lang = 'en', className }: { iso: string; lang?: 'en' | 'te'; className?: string }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const age = Date.now() - new Date(iso).getTime();
    const every = age < 3600_000 ? 15_000 : 60_000;
    const t = setInterval(() => { if (!document.hidden) tick((n) => n + 1); }, every);
    return () => clearInterval(t);
  }, [iso]);
  return <time dateTime={iso} className={className} suppressHydrationWarning title={new Date(iso).toLocaleString(lang === 'te' ? 'te-IN' : 'en-IN')}>{timeAgo(iso, lang)}</time>;
}
