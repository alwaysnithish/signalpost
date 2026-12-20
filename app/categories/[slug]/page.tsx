import { notFound } from 'next/navigation';
import { q } from '@/lib/db';
import FeedCard from '@/components/FeedCard';
import type { FeedItem } from '@/lib/articles';

export const revalidate = 60;
export default async function Page({ params }: { params: { slug: string } }) {
  const cat = (await q<{ id: number; name_en: string }>('select id, name_en from categories where slug=$1 and active', [params.slug]))[0];
  if (!cat) notFound();
  const items = await q<FeedItem>(
    `select a.id as article_id, a.public_id, a.format, a.cover_media_id as cover_id, (select m.public_url from media_assets m where m.id = a.cover_media_id) as cover_url, t.title, t.summary, t.slug, t.lang, a.published_at, $2::text as category from articles a join article_translations t on t.article_id = a.id
     where a.category_id = $1 and a.status in ('published','corrected') and t.status = 'published'
       and t.lang = (select t2.lang from article_translations t2 where t2.article_id = a.id and t2.status = 'published' order by (t2.lang = 'en') desc limit 1)
     order by a.published_at desc limit 30`, [cat.id, cat.name_en]);
  return (
    <div className="feed-wide">
      <h1 className="page-title mb-4">{cat.name_en}</h1>
      {items.length === 0 && <p className="rounded bg-[var(--soft)] p-4">No stories in this category yet.</p>}
      <ul className="feed">{items.map((a) => <FeedCard key={a.slug} a={a} />)}</ul>
    </div>
  );
}
