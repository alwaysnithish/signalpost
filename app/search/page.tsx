import Link from 'next/link';
import { q } from '@/lib/db';
import { articlePath, type Lang } from '@/lib/config';
import { timeAgo } from '@/lib/time';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Search' };

const TYPES: [string, string][] = [['all', 'All'], ['articles', 'Articles'], ['digest', 'Digest'], ['live', 'Live'], ['polls', 'Polls'], ['communities', 'Communities']];
type Story = { title: string; slug: string; lang: Lang; summary: string | null; format: string; category: string | null; published_at: string; tags: string[] };

export default async function Page({ searchParams }: { searchParams: { q?: string; lang?: string; t?: string } }) {
  const term = (searchParams.q ?? '').trim().slice(0, 100);
  const lang = 'all';
  const type = TYPES.some(([k]) => k === searchParams.t) ? searchParams.t! : 'all';
  const showStories = ['all', 'articles', 'digest', 'live'].includes(type);
  const showPolls = type === 'all' || type === 'polls';
  const showCommunities = type === 'all' || type === 'communities';

  const [trending, stories, polls, communities] = await Promise.all([
    q<{ tag: string; n: number }>(
      `select tg as tag, count(*)::int as n from article_translations t
       join articles a on a.id = t.article_id, unnest(t.tags) tg
       where t.status = 'published' and a.status in ('published','corrected') and a.published_at > now() - interval '7 days'
       group by tg order by n desc limit 12`).catch(() => []),
    showStories ? q<Story>(
      `select t.title, t.slug, t.lang, t.summary, a.format, t.tags, a.published_at,
         (select c.name_en from categories c where c.id = a.category_id) as category
       from article_translations t join articles a on a.id = t.article_id
       where ($2 = 'all' or t.lang = $2) and t.lang = (select t2.lang from article_translations t2 where t2.article_id = a.id and t2.status = 'published' order by (t2.lang = 'en') desc limit 1) and t.status = 'published' and a.status in ('published','corrected')
         and ($1 = '' or to_tsvector('simple', t.title || ' ' || coalesce(t.summary, '')) @@ plainto_tsquery('simple', $1)
              or strpos(lower(t.title), lower($1)) > 0 or t.title % $1 or exists (select 1 from unnest(t.tags) tg where tg = lower($1)))
         and ($3 = 'all' or ($3 = 'articles' and a.format = 'article') or ($3 = 'digest' and a.format = 'digest') or ($3 = 'live' and a.format = 'live'))
       order by a.published_at desc limit 40`, [term, lang, type]).catch(() => null) : Promise.resolve([] as Story[]),
    showPolls ? q<{ id: string; question: string }>(
      `select id, question from polls where active and ($1 = '' or question ilike '%' || $1 || '%') order by created_at desc limit 10`, [term]).catch(() => []) : Promise.resolve([]),
    showCommunities ? q<{ slug: string; name: string; kind: string }>(
      `select slug, name, kind from communities where ($1 = '' or name ilike '%' || $1 || '%') order by name limit 10`, [term]).catch(() => []) : Promise.resolve([]),
  ]);

  const qs = (over: Record<string, string>) => {
    const p = new URLSearchParams({ q: term, t: type, ...over });
    return `/search?${p.toString()}`;
  };
  const chip = (on: boolean) => `whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-bold ${on ? 'bg-[var(--bl)] text-[var(--bg)]' : 'glass text-[var(--t2)]'}`;
  const tag = 'rounded-full bg-[var(--sf)] px-2.5 py-0.5 text-xs font-bold text-[var(--bl)] hover:underline';

  const total = (stories?.length ?? 0) + polls.length + communities.length;

  return (
    <div className="space-y-4 wide-page">
      {/* Search bar in the centre of the page */}
      <section className="glass rounded-lg p-5">
        <form action="/search" role="search" className="space-y-3">
          <input type="hidden" name="t" value={type} />
          <input name="q" type="search" defaultValue={term} placeholder="Search stories, topics, people" aria-label="Search"
            className="w-full rounded-md border border-[var(--line)] px-5 py-3 text-base" />
        </form>
        <nav aria-label="Result types" className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {TYPES.map(([k, label]) => (
            <Link key={k} href={qs({ t: k })} aria-current={type === k ? 'true' : undefined} className={chip(type === k)}>{label}</Link>
          ))}
        </nav>
        <div className="mt-4">
          <h2 className="gh !p-0 mb-2">Trending</h2>
          {trending.length === 0
            ? <p className="text-sm text-[var(--mu)]">Hashtags will appear here as stories are published.</p>
            : <div className="flex flex-wrap gap-2">{trending.map((t) => (
                <Link key={t.tag} href={`/search?q=${encodeURIComponent(t.tag)}`} className={tag}>#{t.tag}</Link>
              ))}</div>}
        </div>
      </section>

      {showStories && stories === null && <p role="alert" className="glass rounded-md p-4">Search is unavailable right now. Try again shortly.</p>}
      {term && total === 0 && <p className="glass rounded-md p-4">No results for “{term}”. Try another word or a hashtag from Trending.</p>}

      <ul className="space-y-2">
        {(stories ?? []).map((s) => (
          <li key={`s-${s.lang}-${s.slug}`}>
            <div className="fc !p-4">
              <Link href={articlePath(s.lang, s.slug)} lang={s.lang} className="flex flex-wrap items-center gap-2">
                <span className="chip">{s.format === 'article' ? 'Articles' : s.format === 'digest' ? 'Digest' : s.format === 'live' ? 'Live' : s.format}</span>
                <b className="headline text-base">{s.title}</b>
              </Link>
              <p className="mt-1 text-sm text-[var(--mu)]">{s.category ?? ''}{s.category ? ' · ' : ''}{timeAgo(s.published_at, 'en')}</p>
              {s.tags?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {s.tags.map((t) => <Link key={t} href={`/search?q=${encodeURIComponent(t)}`} className={tag}>#{t}</Link>)}
                </div>
              )}
            </div>
          </li>
        ))}
        {polls.map((p) => (
          <li key={`p-${p.id}`}><Link href="/polls" className="fc !p-4 flex items-center gap-2"><span className="chip">Polls</span><b className="headline text-base">{p.question}</b></Link></li>
        ))}
        {communities.map((c) => (
          <li key={`c-${c.slug}`}><Link href={`/communities/${c.slug}`} className="fc !p-4 flex items-center gap-2"><span className="chip">{c.kind === 'locality' ? 'Local' : 'Communities'}</span><b className="headline text-base">{c.name}</b></Link></li>
        ))}
      </ul>
    </div>
  );
}
