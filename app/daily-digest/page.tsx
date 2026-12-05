import Link from 'next/link';
import { q } from '@/lib/db';
import { articlePath, type Lang } from '@/lib/config';

export const metadata = { title: 'Daily Digest' };
export const revalidate = 60;
type Item = { title: string; slug: string; lang: Lang; category: string };

export default async function Digest({ searchParams }: { searchParams: { l?: string } }) {
  const lang: Lang = searchParams.l === 'te' ? 'te' : 'en';
  const d = (await q<{ id: string; digest_date: string; published_at: string }>('select id, digest_date::text, published_at from digests order by digest_date desc limit 1').catch(() => []))[0];
  const items = d ? await q<Item>(
    `select t.title, t.slug, t.lang, case when $2 = 'te' then c.name_te else c.name_en end as category
     from digest_items di join articles a on a.id = di.article_id join categories c on c.id = a.category_id
     join lateral (select title, slug, lang from article_translations t2 where t2.article_id = a.id and t2.status = 'published' order by (t2.lang = $2) desc limit 1) t on true
     where di.digest_id = $1::uuid and a.status in ('published','corrected') order by di.position`, [d.id, lang]) : [];
  const groups = new Map<string, Item[]>();
  items.forEach((i) => groups.set(i.category, [...(groups.get(i.category) ?? []), i]));
  return (
    <div className="space-y-3" lang={lang}>
      <div className="glass rounded-lg p-5">
        <p className="tp">{lang === 'te' ? 'డైలీ డైజెస్ట్' : 'Daily Digest'}</p>
        <h1 className="my-1 text-2xl font-extrabold">{d ? new Date(d.digest_date + 'T00:00:00').toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', { dateStyle: 'full' }) : lang === 'te' ? 'ఇంకా డైజెస్ట్ లేదు' : 'No digest yet'}</h1>
        <p className="flex gap-3 text-sm"><Link className="text-brand underline" href="?l=en">English</Link><Link className="text-brand underline" href="?l=te" lang="te">తెలుగు</Link></p>
      </div>
      {!d && <p className="glass rounded-md p-4">The first digest appears after the evening edition is built.</p>}
      {[...groups].map(([cat, list]) => (
        <section key={cat} className="fc"><h2 className="gh">{cat}</h2>
          {list.map((i) => <Link key={i.slug} href={articlePath(i.lang, i.slug)} className="rl text-base">{i.title}</Link>)}
        </section>
      ))}
    </div>
  );
}
