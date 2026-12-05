import Link from 'next/link';
import { q } from '@/lib/db';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Live' };
export default async function Page() {
  const rows = await q<{ slug: string; title: string; status: string }>("select slug, title, status from live_events where status <> 'scheduled' order by (status = 'live') desc, created_at desc limit 30");
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-extrabold">Live</h1>
      {rows.length === 0 && <p className="glass rounded-md p-4">No live events right now.</p>}
      <ul className="space-y-3">{rows.map((e) => (
        <li key={e.slug}><Link href={`/live/${e.slug}`} className="fc flex items-center justify-between"><span className="headline font-bold">{e.title}</span><span className="chip">{e.status === 'live' ? 'Live' : 'Ended'}</span></Link></li>
      ))}</ul>
    </div>
  );
}
