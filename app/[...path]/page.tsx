import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { getBySlug, redirectedSlug, type FeedItem } from '@/lib/articles';
import { firstMedia } from '@/lib/cover';
import { coverIdFor } from '@/lib/mediaRef';
import { shortCode } from '@/lib/shortcode';
import VideoGuard from '@/components/VideoGuard';
import ReaderTools from '@/components/ReaderTools';
import { q } from '@/lib/db';
import { sanitize } from '@/lib/sanitize';
import { articlePath, config, formatPublicId, type Lang } from '@/lib/config';
import { originOf } from '@/lib/site';
import { trending } from '@/lib/articles';
import TimeAgo from '@/components/TimeAgo';
import ReactionBar from '@/components/ReactionBar';
import Track from '@/components/Track';
import Comments from '@/components/Comments';
import ShareBar from '@/components/ShareBar';
import ReadingProgress from '@/components/ReadingProgress';
import FeedCard from '@/components/FeedCard';

export const revalidate = 60;
type Props = { params: { path: string[] } };

function parse(path: string[]): { lang: Lang; slug: string } | null {
  const seg = path.map((s) => decodeURIComponent(s));
  const lang: Lang = seg[0] === 'te' ? 'te' : 'en';
  if (seg[0] === 'te') seg.shift();
  return seg.length === 1 ? { lang, slug: seg[0] } : null;
}

const plain = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/** Social preview image: the custom sharing image, else the cover, else the first picture or video thumbnail in the post, else the site card. */
async function socialImage(a: NonNullable<Awaited<ReturnType<typeof getBySlug>>>, origin: string): Promise<string> {
  let id: string | null = a.og_media_id ?? a.cover_id ?? null;
  if (!id) {
    const m = firstMedia(a.body_html);
    if (m) id = await coverIdFor(m).catch(() => null);
  }
  return id ? `${origin}/media/${id}?og=1` : `${origin}/og/${a.public_id}?l=${a.lang}`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = parse(params.path);
  const a = p && (await getBySlug(p.lang, p.slug).catch(() => null));
  if (!a) return {};
  const origin = originOf(headers());
  const path = articlePath(a.lang, a.slug);
  const url = origin + path;
  const title = (a.seo_title || a.title).trim();
  const description = (a.seo_description || a.summary || plain(a.body_html)).slice(0, 200) || undefined;
  const image = await socialImage(a, origin);
  const languages: Record<string, string> = { [a.lang]: url };
  const other = a.langs.find((l) => l !== a.lang);
  if (other && a.other_slug) languages[other] = origin + articlePath(other, a.other_slug);
  return {
    title, description,
    alternates: { canonical: url, languages },
    openGraph: {
      title, description, url, type: 'article', locale: a.lang === 'te' ? 'te_IN' : 'en_IN', siteName: config.brand,
      publishedTime: a.published_at ?? undefined, modifiedTime: a.updated_at, section: a.category ?? undefined, tags: a.tags,
      images: [{ url: image, width: 1200, height: 630, alt: a.title }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
    robots: a.status === 'withdrawn' ? { index: false, follow: false } : undefined,
  };
}

export default async function ArticlePage({ params }: Props) {
  const p = parse(params.path);
  if (!p) notFound();
  const a = await getBySlug(p.lang, p.slug);
  if (!a) {
    const moved = await redirectedSlug(p.lang, p.slug); // the title or slug changed: the old address keeps working
    if (moved) permanentRedirect(articlePath(p.lang, moved));
    notFound();
  }
  const other = a.langs.find((l) => l !== a.lang);
  const text = a.body_html.replace(/<[^>]*>/g, ' ');
  // The first picture or video in a post becomes its cover automatically. If the body already shows it, a banner above would repeat it.
  const coverInBody = !!a.cover_id && ((!!a.cover_url && a.body_html.includes(a.cover_url)) || a.body_html.includes(`/media/${a.cover_id}`));
  const hasBody = text.trim().length > 0 || /<(img|video|iframe|figure)\b/i.test(a.body_html); // a post can be just a video or a picture
  const minutes = Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 200));
  const [fixes, related, views, wm, digest, siblings, hot] = await Promise.all([
    q<{ kind: string; note: string; created_at: string }>('select kind, note, created_at from article_corrections where article_id = $1::uuid order by created_at', [a.id]).catch(() => []),
    q<FeedItem & { article_id: string }>(
      `select x.id as article_id, x.format, t.title, t.summary, t.slug, t.lang, x.published_at,
         (select case when t.lang = 'te' then c.name_te else c.name_en end from categories c where c.id = x.category_id) as category,
         (select count(*) from reactions r where r.article_id = x.id)::int as reactions,
         (select count(*) from comments c where c.article_id = x.id and c.status = 'visible')::int as comments,
         (select count(*) from analytics_events e where e.article_id = x.id and e.kind = 'view')::int as views
       from articles x join article_translations t on t.article_id = x.id
       where x.category_id = (select category_id from articles where id = $1::uuid) and x.id <> $1::uuid
         and t.lang = $2 and t.status = 'published' and x.status in ('published','corrected')
       order by x.published_at desc limit 4`, [a.id, a.lang]).catch(() => []),
    q<{ n: number }>("select count(*)::int as n from analytics_events where article_id = $1::uuid and kind = 'view'", [a.id]).then((r) => r[0]?.n ?? 0).catch(() => 0),
    q<{ value: unknown }>("select value from settings where key = 'watermark_enabled'").then((r) => r[0]?.value !== false).catch(() => true),
    // Interlinking: the digest this story appeared in, the next/previous story in its section, and what is trending.
    q<{ d: string }>('select g.digest_date::text as d from digest_items i join digests g on g.id = i.digest_id where i.article_id = $1::uuid order by g.digest_date desc limit 1', [a.id]).then((r) => r[0]?.d ?? null).catch(() => null),
    q<{ dir: string; title: string; slug: string; lang: Lang }>(
      `(select 'prev' as dir, t.title, t.slug, t.lang from articles x join article_translations t on t.article_id = x.id
          where x.category_id = (select category_id from articles where id = $1::uuid) and t.lang = $2 and t.status = 'published' and x.status in ('published','corrected')
            and x.published_at < (select published_at from articles where id = $1::uuid) order by x.published_at desc limit 1)
       union all
       (select 'next', t.title, t.slug, t.lang from articles x join article_translations t on t.article_id = x.id
          where x.category_id = (select category_id from articles where id = $1::uuid) and t.lang = $2 and t.status = 'published' and x.status in ('published','corrected')
            and x.published_at > (select published_at from articles where id = $1::uuid) order by x.published_at asc limit 1)`, [a.id, a.lang]).catch(() => []),
    trending(a.lang).then((r) => r.filter((x) => x.slug !== a.slug).slice(0, 5)).catch(() => [] as FeedItem[]),
  ]);
  const o = originOf(headers());
  const ld = {
    '@context': 'https://schema.org', '@type': 'NewsArticle', headline: a.seo_title || a.title, description: a.seo_description || a.summary || undefined, image: [await socialImage(a, o)],
    datePublished: a.published_at ?? undefined, dateModified: a.updated_at, inLanguage: a.lang,
    url: o + articlePath(a.lang, a.slug), mainEntityOfPage: o + articlePath(a.lang, a.slug),
    publisher: { '@type': 'Organization', name: config.brand },
  };
  const tx = a.lang === 'te'
    ? { fix: 'సవరణలు మరియు అప్‌డేట్‌లు', rel: 'సంబంధిత కథనాలు', missing: 'ఈ కథనం యొక్క తెలుగు వెర్షన్ ఇంకా రాయబడలేదు.', read: 'ఆంగ్ల వెర్షన్ చదవండి', corr: 'సవరణ', upd: 'అప్‌డేట్', photo: 'ఫోటో', views: 'వీక్షణలు', min: 'నిమి. చదవడం' }
    : { fix: 'Corrections and updates', rel: 'Related stories', missing: 'The Telugu text of this story has not been written yet.', read: 'Read the English version', corr: 'Correction', upd: 'Update', photo: 'Photo', views: 'views', min: 'min read' };


  return (
    <div className="space-y-3">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <ReadingProgress />

      {/* 1. The story */}
      <article lang={a.lang} className="glass rounded-lg p-5 md:p-8">
        {a.status === 'withdrawn' && (
          <p role="status" className="mb-4 rounded-md bg-[var(--soft)] p-3 text-sm">{a.lang === 'te' ? 'ఈ కథనాన్ని ప్రచురణకర్తలు ఉపసంహరించారు.' : 'This story has been withdrawn by the publisher.'}</p>
        )}
        <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-sm text-[var(--mu)]">
          <Link href={a.lang === 'te' ? '/te' : '/'} className="hover:text-[var(--tx)] hover:underline">{a.lang === 'te' ? 'హోమ్' : 'Home'}</Link>
          {a.category && <><span aria-hidden="true">›</span><Link href={`/categories/${a.category}`} className="hover:text-[var(--tx)] hover:underline">{a.category.replace(/-/g, ' ')}</Link></>}
        </nav>
        <header className="flex items-center gap-3">
          <span aria-hidden="true" className="grid h-11 w-11 flex-none place-items-center rounded-full bg-[var(--bl)] text-sm font-extrabold text-[var(--bg)]">{config.brand.replace(/[^A-Z]/g, '').slice(0, 2) || config.brand.slice(0, 2).toUpperCase()}</span>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
            <b>{config.brand} Desk</b>
            <span className="text-[var(--mu)]">
              {a.published_at && <TimeAgo iso={a.published_at} lang={a.lang} />} · {minutes} {tx.min} · {views.toLocaleString(a.lang === 'te' ? 'te-IN' : 'en-IN')} {views === 1 && a.lang !== 'te' ? 'view' : tx.views}
            </span>
          </div>
        </header>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          {a.category && <Link href={`/categories/${a.category}`} className="chip">{a.category}</Link>}
          {other && a.other_slug && <Link className="text-[var(--bl)] underline" hrefLang={other} href={articlePath(other, a.other_slug)}>{other === 'te' ? 'తెలుగు' : 'English'}</Link>}
          <span className="text-[var(--mu)]">{formatPublicId(a.public_id)}</span>
        </div>

        <h1 className="headline mt-3 text-[30px] font-bold leading-[1.2] md:text-[40px]">{a.title}</h1>
        {a.summary && <p className="mt-3 text-[19px] leading-relaxed text-[var(--t2)]">{a.summary}</p>}

        <ReaderTools lang={a.lang} title={a.title} />

        {a.cover_id && !coverInBody && (
          <figure className="mt-6">
            <img src={a.cover_url ?? `/media/${a.cover_id}?w=1600`} alt={a.title} loading="eager" className="w-full rounded-md object-cover" />
          </figure>
        )}

        {hasBody
          ? <><div lang={a.lang} className="article mt-6 text-[var(--t2)]" dangerouslySetInnerHTML={{ __html: sanitize(a.body_html) }} /><VideoGuard /></>
          : <p className="mt-6 rounded-md bg-[var(--soft)] p-4">{tx.missing} {other && a.other_slug && <Link className="text-[var(--bl)] underline" href={articlePath(other, a.other_slug)}>{tx.read}</Link>}</p>}

        {fixes.length > 0 && (
          <section aria-label={tx.fix} className="mt-8 border-t border-[var(--line)] pt-4">
            <h2 className="gh !p-0 mb-2">{tx.fix}</h2>
            <ul className="space-y-2 text-sm">
              {fixes.map((f, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[var(--sf)] px-2.5 py-0.5 text-xs font-bold text-[var(--wr)]">{f.kind === 'correction' ? tx.corr : tx.upd}</span>
                  <span className="text-[var(--t2)]">{f.note}</span>
                  <time className="text-[var(--mu)]" dateTime={f.created_at}>{new Date(f.created_at).toLocaleDateString(a.lang === 'te' ? 'te-IN' : 'en-IN')}</time>
                </li>
              ))}
            </ul>
          </section>
        )}

        {a.tags?.length > 0 && (
          <ul className="mt-6 flex flex-wrap gap-2" aria-label={a.lang === 'te' ? 'హ్యాష్‌ట్యాగ్‌లు' : 'Hashtags'}>
            {a.tags.map((t) => <li key={t}><Link href={`/search?q=${encodeURIComponent(t)}&lang=${a.lang}`} className="rounded-md bg-[var(--sf)] px-3 py-1 text-sm font-bold text-[var(--bl)] hover:underline">#{t}</Link></li>)}
          </ul>
        )}

        {digest && <p className="mt-6 text-sm text-[var(--mu)]">{a.lang === 'te' ? 'ఈ కథనం' : 'Featured in the'} <Link className="text-[var(--bl)] underline" href={`/daily-digest?d=${digest}${a.lang === 'te' ? '&l=te' : ''}`}>{a.lang === 'te' ? 'డైలీ డైజెస్ట్‌లో ఉంది' : 'Daily Digest'}</Link></p>}
        <div className="mt-6"><ReactionBar articleId={a.id} /></div>
        <div className="mt-4"><ShareBar title={a.title} code={shortCode('A', a.public_id)} /></div>
      </article>

      {/* 2. Comments */}
      <Comments articleId={a.id} />

      {/* 3. Related stories, after the comments */}
      {related.length > 0 && (
        <section aria-labelledby="rel" className="space-y-3">
          <h2 id="rel" className="headline px-1 text-[26px] font-bold text-[var(--bl)]">{tx.rel}</h2>
          <ul className="space-y-4">
            {related.map((r) => <FeedCard key={r.lang + r.slug} a={r} />)}
          </ul>
        </section>
      )}

      {siblings.length > 0 && (
        <nav aria-label={a.lang === 'te' ? 'ఈ విభాగంలో' : 'In this section'} className="grid gap-3 sm:grid-cols-2">
          {['prev', 'next'].map((dir) => { const x = siblings.find((r) => r.dir === dir); return x ? (
            <Link key={dir} href={articlePath(x.lang, x.slug)} className={`fc block ${dir === 'next' ? 'sm:text-right' : ''}`}>
              <span className="tp">{dir === 'prev' ? (a.lang === 'te' ? '← మునుపటి' : '← Earlier') : (a.lang === 'te' ? 'తరువాతి →' : 'Newer →')}</span>
              <span className="headline mt-1 line-clamp-2 block text-[1.05rem] font-bold leading-snug">{x.title}</span>
            </Link>) : <span key={dir} />; })}
        </nav>
      )}
      {hot.length > 0 && (
        <section aria-labelledby="hot" className="panel">
          <h2 id="hot" className="gh">{a.lang === 'te' ? 'ట్రెండింగ్' : 'Trending now'}</h2>
          {hot.map((h) => <Link key={h.lang + h.slug} href={articlePath(h.lang, h.slug)} className="rl text-[15px]"><span className="line-clamp-2">{h.title}</span></Link>)}
        </section>
      )}
      <Track articleId={a.id} />
    </div>
  );
}
