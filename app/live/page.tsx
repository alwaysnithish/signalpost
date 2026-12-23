import Link from 'next/link';
import { q } from '@/lib/db';
import TimeAgo from '@/components/TimeAgo';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Live' };

const TOPICS: [string, string][] = [['', 'All'], ['news', 'News'], ['sports', 'Sports'], ['politics', 'Politics'], ['entertainment', 'Entertainment'], ['weather', 'Weather'], ['event', 'Events']];
type Row = { slug: string; title: string; sport: string; summary: string | null; status: string; started_at: string | null; ended_at: string | null; n: number; last_body: string | null; last_at: string | null; cover: string | null };

export default async function Page({ searchParams }: { searchParams: { topic?: string } }) {
  const topic = TOPICS.some(([k]) => k === searchParams.topic) ? searchParams.topic ?? '' : '';
  const rows = await q<Row>(`select e.slug, e.title, e.sport, e.summary, e.status, e.started_at, e.ended_at,
      (select count(*)::int from live_updates u where u.event_id = e.id) as n,
      (select body from live_updates u where u.event_id = e.id order by u.id desc limit 1) as last_body,
      (select created_at from live_updates u where u.event_id = e.id order by u.id desc limit 1) as last_at,
      (select '/media/' || u.media_id || '?w=800' from live_updates u where u.event_id = e.id and u.media_id is not null order by u.id desc limit 1) as cover
    from live_events e where ($1 = '' or e.sport = $1) and (e.status <> 'ended' or e.ended_at > now() - interval '7 days' or e.ended_at is null)
    order by (e.status = 'live') desc, (e.status = 'scheduled') desc, coalesce(e.started_at, e.created_at) desc limit 40`, [topic]).catch(() => []);
  const live = rows.filter((r) => r.status === 'live'), soon = rows.filter((r) => r.status === 'scheduled'), done = rows.filter((r) => r.status === 'ended');
  const card = (e: Row) => (
    <li key={e.slug}>
      <Link href={`/live/${e.slug}`} className="live-card">
        <div className="flex items-center gap-2">
          <span className={`live-badge ${e.status}`}>{e.status === 'live' && <span className="pulse" aria-hidden="true" />}{e.status === 'live' ? 'LIVE' : e.status === 'scheduled' ? 'UPCOMING' : 'ENDED'}</span>
          <span className="chip capitalize">{e.sport}</span>
          {e.started_at && <span className="ml-auto text-xs text-[var(--mu)]">{e.status === 'ended' ? 'Ended ' : 'Started '}<TimeAgo iso={(e.status === 'ended' ? e.ended_at : e.started_at) ?? e.started_at} /></span>}
        </div>
        <h2 className="live-title">{e.title}</h2>
        {e.summary && <p className="text-[var(--t2)]">{e.summary}</p>}
        {e.cover && <img src={e.cover} alt="" loading="lazy" className="live-cover" />}
        {e.last_body && <p className="live-last"><b>Latest{e.last_at && <> · <TimeAgo iso={e.last_at} /></>}</b>{e.last_body}</p>}
        <p className="text-xs text-[var(--mu)]">{e.n} update{e.n === 1 ? '' : 's'}</p>
      </Link>
    </li>
  );
  return (
    <div className="wide-page">
      <div className="px-4 pt-4"><h1 className="page-title">Live</h1><p className="mt-1 text-[var(--mu)]">Events as they happen. This page updates by itself.</p></div>
      <nav aria-label="Topics" className="chips" style={{ justifyContent: 'flex-start' }}>
        {TOPICS.map(([k, l]) => <Link key={k} href={k ? `/live?topic=${k}` : '/live'} aria-current={topic === k ? 'true' : undefined} className="live-topic">{l}</Link>)}
      </nav>
      {rows.length === 0 && <p className="p-6 text-center text-[var(--mu)]">Nothing is live right now. Check back when something happens.</p>}
      {live.length > 0 && <section><h2 className="gh px-4 pt-4">Happening now</h2><ul className="live-list">{live.map(card)}</ul></section>}
      {soon.length > 0 && <section><h2 className="gh px-4 pt-4">Coming up</h2><ul className="live-list">{soon.map(card)}</ul></section>}
      {done.length > 0 && <section><h2 className="gh px-4 pt-4">Recently ended</h2><ul className="live-list">{done.map(card)}</ul></section>}
    </div>
  );
}
