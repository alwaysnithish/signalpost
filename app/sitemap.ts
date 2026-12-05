import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { q } from '@/lib/db';
import { originOf } from '@/lib/site';
import { articlePath } from '@/lib/config';

export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const o = originOf(headers());
  const base: MetadataRoute.Sitemap = [{ url: `${o}/`, changeFrequency: 'hourly' }, { url: `${o}/te`, changeFrequency: 'hourly' }];
  try {
    const [rows, cats] = await Promise.all([
      q<{ slug: string; lang: 'en' | 'te'; updated_at: string }>(
        `select t.slug, t.lang, a.updated_at from article_translations t join articles a on a.id = t.article_id
         where t.status = 'published' and a.status in ('published','corrected') order by a.updated_at desc limit 5000`),
      q<{ slug: string }>('select slug from categories where active'),
    ]);
    return base
      .concat(cats.map((c) => ({ url: `${o}/categories/${encodeURIComponent(c.slug)}`, changeFrequency: 'daily' as const })))
      .concat(rows.map((r) => ({ url: o + articlePath(r.lang, r.slug), lastModified: r.updated_at })));
  } catch {
    return base;
  }
}
