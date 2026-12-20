import Link from 'next/link';
import { headers } from 'next/headers';
import { latest, forYou, trending, type FeedItem } from '@/lib/articles';
import LiveNow, { type LiveEv } from './LiveNow';
import { getUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { config, type Lang } from '@/lib/config';
import { originOf } from '@/lib/site';
import FeedCard from './FeedCard';
import TopStories from './TopStories';

const FM: [string, string][] = [
  ['', 'All'],
  ['article', 'Articles'],
  ['short', 'Short posts'],
  ['image', 'Photos'],
  ['video', 'Videos'],
  ['digest', 'Digest'],
  ['live', 'Live'],
  ['cricket', 'Cricket'],
  ['locality', 'Local'],
  ['poll', 'Polls'],
];

export default async function Home({
  lang,
  fmt,
  tab,
}: {
  lang: Lang;
  fmt?: string;
  tab?: string;
}) {
  const f = FM.some(([k]) => k === fmt) ? fmt || undefined : undefined;

  const u = await getUser().catch(() => null);

  // Tabs: For you, Trending, Latest.
  // Default: For you when signed in, otherwise Latest.
  const active: 'foryou' | 'trending' | 'latest' =
    tab === 'trending'
      ? 'trending'
      : tab === 'latest'
        ? 'latest'
        : u
          ? 'foryou'
          : 'latest';

  const personal = active === 'foryou' && !!u;

  const [items, liveNow, digest] = await Promise.all([
    (
      personal
        ? forYou(lang, u!.id, f)
        : active === 'trending'
          ? trending(lang, f)
          : latest(lang, f)
    ).catch(() => null) as Promise<FeedItem[] | null>,

    q<LiveEv>(
      "select slug, title, sport, score from live_events where status = 'live' order by created_at desc limit 3",
    ).catch(() => [] as LiveEv[]),

    q<{ d: string; n: number }>(
      `select
        d.digest_date::text as d,
        (select count(*) from digest_items i where i.digest_id = d.id)::int as n
       from digests d
       where d.published_at > now() - interval '36 hours'
       order by d.digest_date desc
       limit 1`,
    ).catch(() => []),
  ]);

  const hiddenRows = u
    ? await q<{ article_id: string }>(
        'select article_id from user_hidden where user_id = $1::uuid',
        [u.id],
      ).catch(() => [])
    : [];

  const hidden = new Set(hiddenRows.map((r) => r.article_id));

  const visible = (items ?? []).filter((i) => !i.article_id || !hidden.has(i.article_id));
  // A front-page block (lead story + three more) when there are enough stories and no post-type filter is on.
  const hasCover = (a: FeedItem) => !!(a.cover_url || a.cover_id);
  const hero = !f && visible.length >= 5 ? visible.find(hasCover) ?? null : null;
  const side = hero ? visible.filter((a) => a !== hero).slice(0, 3) : [];
  const shown = new Set<FeedItem>(hero ? [hero, ...side] : []);
  const rest = visible.filter((a) => !shown.has(a));

  const base = lang === 'te' ? '/te' : '/';
  const T =
    lang === 'te'
      ? {
          fy: 'మీకోసం',
          lt: 'తాజా',
          tr: 'ట్రెండింగ్',
          dg: 'నేటి డైజెస్ట్',
          dgn: 'కథనాలు',
          err: 'వార్తలను లోడ్ చేయడం సాధ్యం కాలేదు. కొంతసేపటి తర్వాత మళ్లీ ప్రయత్నించండి.',
          empty: 'ఇంకా ప్రచురించిన వార్తలు లేవు.',
        }
      : {
          fy: 'For you',
          lt: 'Latest',
          tr: 'Trending',
          dg: "Today's digest",
          dgn: 'stories',
          err: 'Stories could not be loaded. Try again in a moment.',
          empty: 'No stories here yet.',
        };

  const o = originOf(headers());
  const site = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: config.brand,
    url: o,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${o}/search?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
  // "For you" only makes sense when signed in.
  const tabs: ['foryou' | 'latest' | 'trending', string][] = [...(u ? ([['foryou', T.fy]] as ['foryou', string][]) : []), ['latest', T.lt], ['trending', T.tr]];
  const link = (extra: string) => `${base}?${extra}`;

  return (
    <div lang={lang} className="feed-wide space-y-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(site).replace(/</g, '\\u003c') }} />
      <h1 className="sr-only">{lang === 'te' ? 'తాజా వార్తలు' : 'Latest news'}</h1>

      <LiveNow initial={liveNow} />

      {/* Feed tabs: equal width, like a timeline */}
      <nav className="tabs" aria-label="Feed">
        {tabs.map(([k, label]) => (
          <Link key={k} href={link(`tab=${k}`)} aria-current={active === k ? 'true' : undefined}><span>{label}</span></Link>
        ))}
      </nav>

      {/* Post type filters */}
      <nav aria-label="Post types" className="chips">
        {FM.map(([k, label]) => (
          <Link
            key={k}
            href={k ? link(`tab=${active}&f=${k}`) : link(`tab=${active}`)}
            aria-current={(f ?? '') === k ? 'true' : undefined}
            className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${(f ?? '') === k ? 'border-[var(--tx)] bg-[var(--tx)] text-[var(--bg)]' : 'border-[var(--line)] bg-[var(--card)] text-[var(--t2)] hover:border-[var(--mu)]'}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {hero && <TopStories hero={hero} side={side} lang={lang} />}

      {digest[0] && (
        <Link href={`/daily-digest?d=${digest[0].d}${lang === 'te' ? '&l=te' : ''}`} className="fc flex items-center justify-between gap-3 !p-3.5">
          <span>
            <span className="tp block">{T.dg}</span>
            <span className="headline text-[1.05rem] font-bold">{digest[0].n} {T.dgn}</span>
          </span>
          <span aria-hidden="true" className="text-[var(--mu)]">›</span>
        </Link>
      )}

      {items === null && <p role="alert" className="glass rounded-xl p-4">{T.err}</p>}
      {items !== null && visible.length === 0 && <p className="glass rounded-xl p-4">{T.empty}</p>}

      <ul className="feed">{rest.map((a) => <FeedCard key={a.lang + a.slug} a={a} />)}</ul>
    </div>
  );
}
