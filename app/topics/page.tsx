import Link from 'next/link';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Topics' };
export default async function Page() {
  const cats = await q<{ slug: string; name_en: string; name_te: string; n: number }>(
    `select c.slug, c.name_en, c.name_te,
       (select count(*)::int from articles a where a.category_id = c.id and a.status in ('published','corrected')) as n
     from categories c where c.active order by c.sort_order`);
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-extrabold">Topics</h1>
      <p className="text-sm text-[var(--mu)]">Pick a topic to read its stories. Set your interests in your profile to shape For you.</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {cats.map((c) => (
          <li key={c.slug}><Link href={`/categories/${c.slug}`} className="fc block">
            <b className="headline text-lg">{c.name_en}</b> <span lang="te" className="text-[var(--mu)]">{c.name_te}</span>
            <p className="text-sm text-[var(--mu)]">{c.n} {c.n === 1 ? 'story' : 'stories'}</p>
          </Link></li>
        ))}
      </ul>
    </div>
  );
}
