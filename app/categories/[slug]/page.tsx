import { notFound } from 'next/navigation';
import { q } from '@/lib/db';
import FeedCard from '@/components/FeedCard';
import type { FeedItem } from '@/lib/articles';

export const revalidate = 60;
export default async function Page({ params }: { params: { slug: string } }) {
  const cat = (await q<{ id: number; name_en: string }>('select id, name_en from categories where slug=$1 and active', [params.slug]))[0];
  if (!cat) notFound();
  const items = await q<FeedItem>(
    `select t.title, t.slug, t.lang, t.summary, a.published_at, null as category from articles a join article_translations t on t.article_id = a.id
     where a.category_id = $1 and a.status in ('published','corrected') and t.status = 'published' and t.lang = 'en'
     order by a.published_at desc limit 30`, [cat.id]);
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">{cat.name_en}</h1>
      {items.length === 0 && <p className="rounded bg-[var(--soft)] p-4">No stories in this category yet.</p>}
      <ul className="space-y-3">{items.map((a) => <FeedCard key={a.slug} a={a} />)}</ul>
    </div>
  );
}
