import Link from 'next/link';
import { q } from '@/lib/db';
import TimeAgo from '@/components/TimeAgo';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Live' };
type Row = { slug: string; title: string; status: string; score: { a?: { name: string; score: string }; b?: { name: string; score: string }; note?: string } | null; last_body: string | null; last_at: string | null };
export default async function Page() {
  const rows = await q<Row>(`select e.slug, e.title, e.status, e.score,
      (select body from live_updates u where u.event_id = e.id order by u.id desc limit 1) as last_body,
      (select created_at from live_updates u where u.event_id = e.id order by u.id desc limit 1) as last_at
    from live_events e where e.status <> 'scheduled' order by (e.status = 'live') desc, e.created_at desc limit 30`).catch(() => []);
  const live = rows.filter((r) => r.status === 'live'), done = rows.filter((r) => r.status !== 'live');
  const card = (e: Row) => {
    const t = [e.score?.a, e.score?.b].filter((x): x is { name: string; score: string } => !!x?.name);
    return (
      <li key={e.slug}>
        <Link href={`/live/${e.slug}`} className="fc block">
          <div className="flex items-center justify-between gap-2"><span className="headline text-lg font-bold">{e.title}</span>
            <span className="chip inline-flex items-center gap-1.5">{e.status === 'live' && <span className="pulse" aria-hidden="true" />}{e.status === 'live' ? 'Live' : 'Ended'}</span></div>
          {t.length > 0 && <p className="mt-1 text-[var(--t2)]">{t.map((x) => `${x.name} ${x.score}`).join('  ·  ')}</p>}
          {e.score?.note && <p className="text-sm text-[var(--mu)]">{e.score.note}</p>}
          {e.last_body && <p className="mt-2 line-clamp-2 border-t border-[var(--line)] pt-2 text-sm"><span className="text-[var(--mu)]">Latest, {e.last_at && <TimeAgo iso={e.last_at} />}: </span>{e.last_body}</p>}
        </Link>
      </li>
    );
  };
  return (
    <div className="space-y-4">
      <h1 className="text-[2rem]">Live</h1>
      {rows.length === 0 && <p className="glass rounded-md p-4">No live events right now. Check back when a match starts.</p>}
      {live.length > 0 && <section><h2 className="gh">Happening now</h2><ul className="space-y-3">{live.map(card)}</ul></section>}
      {done.length > 0 && <section><h2 className="gh">Earlier</h2><ul className="space-y-3">{done.map(card)}</ul></section>}
    </div>
  );
}
