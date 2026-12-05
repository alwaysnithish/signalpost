import Link from 'next/link';
import { q } from '@/lib/db';
import { articlePath, type Lang } from '@/lib/config';
import QuickPoll from './QuickPoll';

type Live = { slug: string; title: string; score: Record<string, { name: string; score: string } | undefined> };
type Rise = { title: string; slug: string; lang: Lang };
const STORY = `join lateral (select title, slug, lang from article_translations x where x.article_id = a.id and x.status = 'published' order by (x.lang = 'en') desc limit 1) t on true`;

// The approved artifact's right column, filled with real data: live scoreboard, rising signals, quick poll, your communities, topics.
export default async function RightPanel({ userId, cats }: { userId: string | null; cats: { slug: string; name_en: string; name_te: string }[] }) {
  const [live, rising, mine] = await Promise.all([
    q<Live>("select slug, title, score from live_events where status = 'live' order by created_at desc limit 1").catch(() => []),
    q<Rise>(`select t.title, t.slug, t.lang from analytics_events e join articles a on a.id = e.article_id ${STORY}
             where e.kind = 'view' and e.at > now() - interval '24 hours' and a.status in ('published','corrected')
             group by t.title, t.slug, t.lang order by count(*) desc limit 4`).catch(() => []),
    userId ? q<{ slug: string; name: string }>('select c.slug, c.name from community_members m join communities c on c.id = m.community_id where m.user_id = $1::uuid order by c.name limit 5', [userId]).catch(() => []) : Promise.resolve([] as { slug: string; name: string }[]),
  ]);
  const signals = rising.length ? rising : await q<Rise>(`select t.title, t.slug, t.lang from articles a ${STORY} where a.status in ('published','corrected') order by a.published_at desc limit 4`).catch(() => []);
  const teams = live[0] ? Object.values(live[0].score ?? {}).filter((x): x is { name: string; score: string } => !!x && !!x.name) : [];
  return (
    <>
      {live[0] && (
        <section className="panel" aria-labelledby="sb"><h2 id="sb" className="gh">Scoreboard</h2>
          <Link href={`/live/${live[0].slug}`} className="block px-2 pb-1">
            <p className="mb-1 text-sm"><span className="pulse" aria-hidden="true" /> <b>{live[0].title}</b></p>
            {teams.map((t) => <div key={t.name} className="flex justify-between py-0.5"><b>{t.name}</b><b>{t.score}</b></div>)}
          </Link>
        </section>
      )}
      {signals.length > 0 && (
        <section className="panel" aria-labelledby="rs"><h2 id="rs" className="gh">Rising signals</h2>
          {signals.map((s, i) => (
            <Link key={s.slug} href={articlePath(s.lang, s.slug)} className="rl text-sm">
              <span className="sig" aria-hidden="true">{[1, 2, 3, 4].map((n) => <i key={n} className={n <= 4 - i ? 'on' : ''} style={{ height: 4 + n * 4 }} />)}</span>
              <span className="line-clamp-2">{s.title}</span>
            </Link>
          ))}
        </section>
      )}
      <QuickPoll />
      <section className="panel" aria-labelledby="yc"><h2 id="yc" className="gh">Your communities</h2>
        {mine.length > 0 ? mine.map((c) => <Link key={c.slug} href={`/communities/${c.slug}`} className="rl text-sm">{c.name}</Link>)
          : <p className="px-2 pb-1 text-sm text-[var(--mu)]">{userId ? 'You have not joined any yet. ' : 'Sign in to join. '}<Link href="/communities" className="text-[var(--bl)] underline">Browse communities</Link></p>}
      </section>
      <section className="panel" aria-labelledby="tp"><h2 id="tp" className="gh">Topics</h2>
        {cats.map((c) => <Link key={c.slug} href={`/categories/${c.slug}`} className="rl text-sm"><span className="font-semibold">{c.name_en}</span><span lang="te" className="ml-auto text-[var(--mu)]">{c.name_te}</span></Link>)}
      </section>
    </>
  );
}
