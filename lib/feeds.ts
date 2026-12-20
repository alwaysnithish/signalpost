import { q } from './db';
import { cachedFeed } from './feedCache';
import { sanitize } from './sanitize';
import { articlePath, config, type Lang, type FeedLang } from './config';

// RSS 2.0 feeds, so readers, aggregators and other apps can follow the site. Cached for a short time and cleared when a post changes.
type Row = { slug: string; lang: Lang; title: string; summary: string | null; body_html: string; published_at: string; updated_at: string; category: string | null; cover: string | null; cover_id: string | null };

const feedRows = cachedFeed('rss', async (lang: FeedLang, category: string | null): Promise<Row[]> =>
  q<Row>(
    `select t.slug, t.lang, t.title, t.summary, t.body_html, a.published_at, a.updated_at,
            (select c.name_en from categories c where c.id = a.category_id) as category,
            (select m.public_url from media_assets m where m.id = a.cover_media_id) as cover, a.cover_media_id as cover_id
     from articles a join article_translations t on t.article_id = a.id
     where (case when $1::text = 'all' then t.lang = (select t2.lang from article_translations t2 where t2.article_id = a.id and t2.status = 'published' order by (t2.lang = 'en') desc limit 1) else t.lang = $1::text end)
       and t.status = 'published' and a.status in ('published','corrected')
       and ($2::text is null or a.category_id = (select id from categories where slug = $2))
     order by a.published_at desc limit 30`, [lang, category]));

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cdata = (s: string) => `<![CDATA[${s.replace(/\]\]>/g, ']]]]><![CDATA[>')}]]>`;
const rfc822 = (d: string) => new Date(d).toUTCString();

/** Make addresses inside story HTML absolute, because a feed reader opens them away from this site. */
const absolutize = (html: string, origin: string) => html.replace(/(src|href)="\/(?!\/)/g, `$1="${origin}/`);

export async function buildFeed(opts: { origin: string; lang: FeedLang; category?: string | null; selfPath: string }) {
  const { origin, lang, selfPath } = opts;
  const rows = await feedRows(lang, opts.category ?? null);
  const catName = opts.category ? rows[0]?.category ?? opts.category : null;
  const title = `${config.brand}${catName ? ` · ${catName}` : ''}${lang === 'te' ? ' (తెలుగు)' : ''}`;
  const desc = lang === 'te' ? `${config.brand} తాజా వార్తలు` : `Latest stories from ${config.brand}`;
  const home = origin + (lang === 'te' ? '/te' : '/');
  const items = rows.map((r) => {
    const link = origin + articlePath(r.lang, r.slug);
    const img = r.cover ?? (r.cover_id ? `${origin}/media/${r.cover_id}?og=1` : null);
    return `<item><title>${esc(r.title)}</title><link>${esc(link)}</link><guid isPermaLink="true">${esc(link)}</guid>` +
      `<pubDate>${rfc822(r.published_at)}</pubDate>` +
      (r.category ? `<category>${esc(r.category)}</category>` : '') +
      (r.summary ? `<description>${esc(r.summary)}</description>` : '') +
      `<content:encoded>${cdata(absolutize(sanitize(r.body_html), origin))}</content:encoded>` +
      (img ? `<media:content url="${esc(img)}" medium="image"/>` : '') + `</item>`;
  }).join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:media="http://search.yahoo.com/mrss/">` +
    `<channel><title>${esc(title)}</title><link>${esc(home)}</link><description>${esc(desc)}</description><language>${lang === 'te' ? 'te-IN' : 'en-IN'}</language>` +
    `<lastBuildDate>${rfc822(rows[0]?.updated_at ?? new Date().toISOString())}</lastBuildDate><atom:link href="${esc(origin + selfPath)}" rel="self" type="application/rss+xml"/>${items}</channel></rss>`;
  return new Response(xml, { headers: { 'content-type': 'application/rss+xml; charset=utf-8', 'cache-control': 'public, max-age=300, s-maxage=300' } });
}
