import Link from 'next/link';
import { q } from '@/lib/db';
import { articlePath, type Lang } from '@/lib/config';

export const metadata = { title: 'Daily Digest' };
export const revalidate = 60;
type Item = { title: string; slug: string; lang: Lang; category: string };
type D = { id: string; digest_date: string; published_at: string };

export default async function Digest({ searchParams }: { searchParams: { d?: string } }) {
  const want = /^\d{4}-\d{2}-\d{2}$/.test(searchParams.d ?? '') ? searchParams.d! : null;
  const d = (await q<D>(want
    ? 'select id, digest_date::text, published_at from digests where digest_date = $1::date'
    : 'select id, digest_date::text, published_at from digests order by digest_date desc limit 1', want ? [want] : []).catch(() => []))[0];
  const [items, older, newer, archive] = d ? await Promise.all([
    q<Item>(
      `select t.title, t.slug, t.lang, c.name_en as category
       from digest_items di join articles a on a.id = di.article_id join categories c on c.id = a.category_id
       join lateral (select title, slug, lang from article_translations t2 where t2.article_id = a.id and t2.status = 'published' order by (t2.lang = 'en') desc limit 1) t on true
       where di.digest_id = $1::uuid and a.status in ('published','corrected') order by di.position`, [d.id]).catch(() => []),
    q<{ d: string }>('select digest_date::text as d from digests where digest_date < $1::date order by digest_date desc limit 1', [d.digest_date]).catch(() => []),
    q<{ d: string }>('select digest_date::text as d from digests where digest_date > $1::date order by digest_date limit 1', [d.digest_date]).catch(() => []),
    q<{ d: string; n: number }>('select g.digest_date::text as d, (select count(*) from digest_items i where i.digest_id = g.id)::int as n from digests g order by g.digest_date desc limit 14').catch(() => []),
  ]) : [[], [], [], []] as [Item[], { d: string }[], { d: string }[], { d: string; n: number }[]];
  const groups = new Map<string, Item[]>();
  items.forEach((i) => groups.set(i.category, [...(groups.get(i.category) ?? []), i]));
  const loc = 'en-IN';
  const fmt = (x: string, o: Intl.DateTimeFormatOptions) => new Date(x + 'T00:00:00').toLocaleDateString(loc, o);
  const href = (x: string) => `/daily-digest?d=${x}`;
  return (
    <div className="space-y-4">
      <div className="glass rounded-lg p-5">
        <p className="tp">Daily Digest</p>
        <h1 className="my-1 text-[1.8rem]">{d ? fmt(d.digest_date, { dateStyle: 'full' }) : 'No digest yet'}</h1>
        {d && <p className="text-sm text-[var(--mu)]">{items.length} stories</p>}
      </div>
      {!d && <p className="glass rounded-md p-4">The first digest appears after the evening edition is built.</p>}
      {[...groups].map(([cat, list]) => (
        <section key={cat} className="fc"><h2 className="gh">{cat}</h2>
          {list.map((i) => <Link key={i.slug} href={articlePath(i.lang, i.slug)} className="rl text-base">{i.title}</Link>)}
        </section>
      ))}
      {d && (
        <nav aria-label="Digest dates" className="flex items-center justify-between gap-3 text-sm font-medium">
          {older[0] ? <Link href={href(older[0].d)} className="chip !px-3 !py-1.5">← {fmt(older[0].d, { day: 'numeric', month: 'short' })}</Link> : <span />}
          {newer[0] ? <Link href={href(newer[0].d)} className="chip !px-3 !py-1.5">{fmt(newer[0].d, { day: 'numeric', month: 'short' })} →</Link> : <span />}
        </nav>
      )}
      {archive.length > 1 && (
        <section className="panel"><h2 className="gh">Earlier digests</h2>
          {archive.map((x) => <Link key={x.d} href={href(x.d)} aria-current={d?.digest_date === x.d ? 'page' : undefined} className="rl text-sm">{fmt(x.d, { weekday: 'short', day: 'numeric', month: 'short' })}<span className="ml-auto text-[var(--mu)]">{x.n}</span></Link>)}
        </section>
      )}
    </div>
  );
}
