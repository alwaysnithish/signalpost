'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

type Team = { name: string; score: string; overs?: string };
export type LiveEv = { slug: string; title: string; sport: string; last_body?: string | null; score: { a?: Team; b?: Team; note?: string; batting?: string } | null };

// Strip of live events. Refreshes itself every 15 seconds while the tab is visible.
export default function LiveNow({ initial }: { initial: LiveEv[] }) {
  const [evs, setEvs] = useState(initial);
  useEffect(() => {
    let alive = true;
    const pull = () => { if (document.hidden) return; fetch('/api/live/now', { cache: 'no-store' }).then((r) => r.json()).then((j) => alive && setEvs(j.events ?? [])).catch(() => {}); };
    const t = setInterval(pull, 15000);
    document.addEventListener('visibilitychange', pull);
    return () => { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', pull); };
  }, []);
  if (!evs.length) return null;
  return (
    <section aria-label="Live now" className="space-y-2">
      {evs.map((e) => {
        const teams = [e.score?.a, e.score?.b].filter((t): t is Team => !!t?.name);
        return (
          <Link key={e.slug} href={`/live/${e.slug}`} className="fc live-strip flex items-center gap-3 !p-3.5">
            <span className="pulse" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="tp block capitalize">Live now · {e.sport}</span>
              <span className="block truncate text-[1.02rem] font-bold">{e.title}</span>
              {e.last_body && <span className="block truncate text-sm text-[var(--t2)]">{e.last_body}</span>}
              {!e.last_body && teams.length > 0 && <span className="block truncate text-sm text-[var(--t2)]">{teams.map((t) => `${t.name} ${t.score}`).join('  ·  ')}</span>}
            </span>
            <span aria-hidden="true" className="text-[var(--mu)]">›</span>
          </Link>
        );
      })}
    </section>
  );
}
