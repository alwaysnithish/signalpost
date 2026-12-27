import { notFound, permanentRedirect } from 'next/navigation';
import Link from 'next/link';
import ShareMenu from '@/components/ShareMenu';
import { shortCode } from '@/lib/shortcode';
import { q } from '@/lib/db';
import LiveFeed from '@/components/LiveFeed';
import { originOf } from '@/lib/site';
import { headers } from 'next/headers';
import { twitterSite } from '@/lib/shareMeta';
import { config } from '@/lib/config';

export const dynamic = 'force-dynamic';
type Ev = { id: string; public_id: string; title: string; sport: string; summary: string | null; status: string; started_at: string | null; ended_at: string | null; score: Record<string, unknown> | null };
export async function generateMetadata({ params }: { params: { slug: string } }) {
  const e = (await q<{ title: string; summary: string | null; sport: string; last: string | null; img: string | null }>(
    `select e.title, e.summary, e.sport, (select body from live_updates u where u.event_id = e.id order by u.id desc limit 1) as last,
            (select u.media_id::text from live_updates u where u.event_id = e.id and u.media_id is not null order by u.id desc limit 1) as img
       from live_events e where e.slug = $1`, [params.slug]).catch(() => []))[0];
  if (!e) return {};
  const origin = originOf(headers());
  const title = `Live: ${e.title}`;
  const description = (e.summary || e.last || `Follow ${e.title} live on ${config.brand}.`).slice(0, 200);
  const image = e.img ? `${origin}/media/${e.img}?og=1` : `${origin}/og/0?live=${encodeURIComponent(params.slug)}`;
  const site = await twitterSite();
  return {
    title, description, alternates: { canonical: `${origin}/live/${params.slug}` },
    openGraph: { title, description, type: 'website', siteName: config.brand, url: `${origin}/live/${params.slug}`, images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: 'summary_large_image', title, description, images: [image], ...(site ? { site } : {}) },
  };
}
export default async function Page({ params }: { params: { slug: string } }) {
  if (/^\d{1,12}$/.test(params.slug)) {
    const hit = (await q<{ slug: string }>('select slug from live_events where public_id = $1::bigint', [params.slug]).catch(() => []))[0];
    if (hit) permanentRedirect(`/live/${hit.slug}`);
  }
  const ev = (await q<Ev>('select id, public_id::text, title, sport, summary, status, started_at, ended_at, score from live_events where slug = $1', [params.slug]))[0];
  if (!ev) notFound();
  const ups = await q<{ id: string; body: string; kind: string; pinned: boolean; image: string | null; created_at: string }>(
    `select u.id::text, u.body, u.kind, u.pinned, case when u.media_id is not null then '/media/' || u.media_id || '?w=1200' end as image, u.created_at
       from live_updates u where u.event_id = $1::uuid order by u.id desc limit 100`, [ev.id]);
  return (
    <div className="wide-page">
      <div className="post-topbar">
        <Link href="/live" aria-label="Back to live" className="post-back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7" /></svg></Link>
        <b>Live</b>
        <span className="ml-auto"><ShareMenu title={ev.title} code={shortCode('L', ev.public_id)} /></span>
      </div>
      <LiveFeed eventId={ev.id} title={ev.title} topic={ev.sport} summary={ev.summary} startedAt={ev.started_at} endedAt={ev.ended_at}
        initial={ups.map((x) => ({ ...x, id: Number(x.id) }))} status={ev.status} score={(ev.score ?? {}) as never} />
    </div>
  );
}
