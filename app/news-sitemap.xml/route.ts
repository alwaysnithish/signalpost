import { headers } from 'next/headers';
import { q } from '@/lib/db';
import { articlePath, config, type Lang } from '@/lib/config';
import { originOf } from '@/lib/site';

export const dynamic = 'force-dynamic';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Google News sitemap: stories from the last 48 hours (Google ignores older ones), with title, language and publication time.
export async function GET() {
  const o = originOf(headers());
  const rows = await q<{ slug: string; lang: Lang; title: string; published_at: string }>(
    `select t.slug, t.lang, t.title, a.published_at from articles a join article_translations t on t.article_id = a.id
     where t.status = 'published' and a.status in ('published','corrected') and a.published_at > now() - interval '48 hours'
     order by a.published_at desc limit 1000`).catch(() => []);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">` +
    rows.map((r) => `<url><loc>${esc(o + articlePath(r.lang, r.slug))}</loc><news:news><news:publication><news:name>${esc(config.brand)}</news:name><news:language>${r.lang}</news:language></news:publication>` +
      `<news:publication_date>${new Date(r.published_at).toISOString()}</news:publication_date><news:title>${esc(r.title)}</news:title></news:news></url>`).join('') + `</urlset>`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=300, s-maxage=300' } });
}
