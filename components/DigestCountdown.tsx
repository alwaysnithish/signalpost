'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

// Next occurrence of HH:MM in India Standard Time (UTC+5:30, no daylight saving).
function nextAt(hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 3600e3);
  const t = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), h, m) - 5.5 * 3600e3);
  if (t <= now) t.setTime(t.getTime() + 864e5);
  return t;
}

export default function DigestCountdown({ time, card = false }: { time: string; card?: boolean }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, nextAt(time).getTime() - Date.now()));
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [time]);
  const h = left === null ? 0 : Math.floor(left / 3600e3), m = left === null ? 0 : Math.floor((left % 3600e3) / 60e3);
  const pct = left === null ? 0 : Math.round(100 - (left / 864e5) * 100);
  return (
    <Link href="/daily-digest" className={card ? 'fc digest-card flex items-center gap-3 !p-3.5 lg:hidden' : 'panel digest-panel flex items-center gap-3'} aria-labelledby="dg">
      <div aria-hidden="true" className="h-11 w-11 flex-none rounded-full" style={{ background: `conic-gradient(var(--bl) 0 ${Math.max(pct, 3)}%, color-mix(in srgb, var(--mu) 30%, transparent) 0)`, WebkitMask: 'radial-gradient(circle, transparent 14px, #000 15px)', mask: 'radial-gradient(circle, transparent 14px, #000 15px)' }} />
      <div>
        <b id="dg">Tonight’s digest</b>
        <div className="text-sm text-[var(--mu)]">{time} IST · {left === null ? '' : `${h}h ${m}m left`}</div>
      </div>
      <span aria-hidden="true" className="ml-auto text-[var(--mu)]">›</span>
    </Link>
  );
}
