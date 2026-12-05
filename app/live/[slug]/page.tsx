import { notFound } from 'next/navigation';
import { q } from '@/lib/db';
import LiveFeed from '@/components/LiveFeed';

export const dynamic = 'force-dynamic';
export default async function Page({ params }: { params: { slug: string } }) {
  const ev = (await q<{ id: string; title: string; status: string; score: Record<string, { name: string; score: string }> }>(
    'select id, title, status, score from live_events where slug = $1', [params.slug]))[0];
  if (!ev) notFound();
  const ups = await q<{ id: string; body: string; created_at: string }>(
    'select id::text, body, created_at from live_updates where event_id = $1::uuid order by id desc limit 50', [ev.id]);
  const initial = ups.map((x) => ({ ...x, id: Number(x.id) }));
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-extrabold">{ev.title}</h1>
      <LiveFeed eventId={ev.id} initial={initial} status={ev.status} score={ev.score ?? {}} />
    </div>
  );
}
