import Link from 'next/link';
import { headers } from 'next/headers';
import { latest, forYou, trending, type FeedItem } from '@/lib/articles';
import LiveNow, { type LiveEv } from './LiveNow';
import { getUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { config, type Lang } from '@/lib/config';
import { originOf } from '@/lib/site';
import FeedCard from './FeedCard';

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

  const visible = (items ?? []).filter(
    (i) => !i.article_id || !hidden.has(i.article_id),
  );

  const base = lang === 'te' ? '/te' : '/';

  const T =
    lang === 'te'
      ? {
          fy: 'మీకోసం',
          lt: 'తాజా',
          tr: 'ట్రెండింగ్',
          dg: 'నేటి డైజెస్ట్',
          dgn: 'కథనాలు',
          sign: 'మీకోసం ఫీడ్ కోసం సైన్ ఇన్ చేయండి.',
          err: 'వార్తలను లోడ్ చేయడం సాధ్యం కాలేదు.',
          empty: 'ఇంకా ప్రచురించిన వార్తలు లేవు.',
        }
      : {
          fy: 'For you',
          lt: 'Latest',
          tr: 'Trending',
          dg: "Today's digest",
          dgn: 'stories',
          sign: 'Sign in for a For you feed based on your interests. You can read everything without signing in.',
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

  return (
    <div lang={lang} className="space-y-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(site).replace(/</g, '\\u003c'),
        }}
      />

      <h1 className="sr-only">
        {lang === 'te' ? 'తాజా వార్తలు' : 'Latest news'}
      </h1>

      {/* Feed navigation */}
      <nav className="tabs" aria-label="Feed">
        <Link
          href={`${base}?tab=foryou`}
          aria-current={active === 'foryou' ? 'page' : undefined}
        >
          {T.fy}
        </Link>

        <Link
          href={`${base}?tab=trending`}
          aria-current={active === 'trending' ? 'page' : undefined}
        >
          {T.tr}
        </Link>

        <Link
          href={`${base}?tab=latest`}
          aria-current={active === 'latest' ? 'page' : undefined}
        >
          {T.lt}
        </Link>
      </nav>

      {/* Live updates */}
      <LiveNow initial={liveNow} />

      {/* Daily digest */}
      {digest[0] && (
        <Link
          href={`/daily-digest?d=${digest[0].d}${lang === 'te' ? '&l=te' : ''}`}
          className="fc flex items-center justify-between gap-3 !p-3.5"
        >
          <span>
            <span className="tp block">{T.dg}</span>
            <span className="headline text-[1.05rem] font-bold">
              {digest[0].n} {T.dgn}
            </span>
          </span>

          <span aria-hidden="true" className="text-[var(--mu)]">
            ›
          </span>
        </Link>
      )}

      {!u && (
        <p className="text-sm text-[var(--mu)]">
          {T.sign}
        </p>
      )}

      {/* Post type filters */}
      <nav
        aria-label="Post types"
        className="flex gap-2 overflow-x-auto pb-1"
      >
        {FM.map(([k, label]) => (
          <Link
            key={k}
            href={k ? `${base}?f=${k}` : base}
            aria-current={(f ?? '') === k ? 'true' : undefined}
            className={`whitespace-nowrap rounded-md border px-3 py-1 text-sm font-medium ${
              (f ?? '') === k
                ? 'border-[var(--bl)] bg-[var(--bl)] text-[var(--bg)]'
                : 'border-[var(--line)] bg-[var(--card)] text-[var(--t2)] hover:border-[var(--mu)]'
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {/* Feed states */}
      {items === null && (
        <p role="alert" className="glass rounded-md p-4">
          {T.err}
        </p>
      )}

      {items !== null && visible.length === 0 && (
        <p className="glass rounded-md p-4">
          {T.empty}
        </p>
      )}

      {/* Stories */}
      <ul className="space-y-3">
        {visible.map((a) => (
          <FeedCard key={a.lang + a.slug} a={a} />
        ))}
      </ul>
    </div>
  );
}
