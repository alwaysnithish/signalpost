import { notFound, permanentRedirect } from 'next/navigation';
import ShareBar from '@/components/ShareBar';
import { shortCode } from '@/lib/shortcode';
import { q } from '@/lib/db';
import LiveFeed from '@/components/LiveFeed';

export const dynamic = 'force-dynamic';
export default async function Page({ params }: { params: { slug: string } }) {
  if (/^\d{1,12}$/.test(params.slug)) { // /live/<number> (permanent ID) goes to the event's address
    const hit = (await q<{ slug: string }>('select slug from live_events where public_id = $1::bigint', [params.slug]).catch(() => []))[0];
    if (hit) permanentRedirect(`/live/${hit.slug}`);
  }
  const ev = (await q<{ id: string; public_id: string; title: string; status: string; score: Record<string, { name: string; score: string }> }>(
    'select id, public_id::text, title, status, score from live_events where slug = $1', [params.slug]))[0];
  if (!ev) notFound();
  const ups = await q<{ id: string; body: string; created_at: string }>(
    'select id::text, body, created_at from live_updates where event_id = $1::uuid order by id desc limit 50', [ev.id]);
  const initial = ups.map((x) => ({ ...x, id: Number(x.id) }));
  return (
    <div className="space-y-3">
      <h1 className="text-[2rem]">{ev.title}</h1>
      <LiveFeed eventId={ev.id} initial={initial} status={ev.status} score={ev.score ?? {}} />
      <ShareBar title={ev.title} code={shortCode('L', ev.public_id)} />
    </div>
  );
}
