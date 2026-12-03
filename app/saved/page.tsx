import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { q } from '@/lib/db';
import type { FeedItem } from '@/lib/articles';
import FeedCard from '@/components/FeedCard';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Saved' };
export default async function Page() {
  const u = await getUser();
  if (!u) redirect('/login');
  const items = await q<FeedItem & { article_id: string }>(
    `select a.id as article_id, a.format, t.title, t.summary, t.slug, t.lang, a.published_at, null as category,
       (select count(*) from reactions r where r.article_id = a.id)::int as reactions,
       (select count(*) from comments c where c.article_id = a.id and c.status = 'visible')::int as comments
     from saves s join articles a on a.id = s.article_id
     join lateral (select title, summary, slug, lang from article_translations x where x.article_id = a.id and x.status = 'published' order by (x.lang = 'en') desc limit 1) t on true
     where s.user_id = $1::uuid and a.status in ('published','corrected')
     order by s.created_at desc limit 100`, [u.id]);
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-extrabold">Saved</h1>
      {items.length === 0 && <p className="glass rounded-2xl p-4">Nothing saved yet. Tap Save on any story to keep it here.</p>}
      <ul className="space-y-3">{items.map((a) => <FeedCard key={a.article_id + a.lang} a={a} />)}</ul>
    </div>
  );
}
