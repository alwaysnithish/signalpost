import { cache } from 'react';
import { q } from './db';
import type { Lang } from './config';

export type ArticleView = {
  id: string; public_id: number; status: string; published_at: string | null; updated_at: string;
  title: string; summary: string | null; body_html: string; lang: Lang; slug: string; tags: string[];
  langs: Lang[]; other_slug: string | null; category: string | null; cover_id: string | null;
};

export const getBySlug = cache(async (lang: Lang, slug: string): Promise<ArticleView | null> => {
  const rows = await q<ArticleView>(
    `select a.id, a.public_id, a.status, a.published_at, a.updated_at, a.cover_media_id as cover_id, t.title, t.summary, t.body_html, t.lang, t.slug, t.tags,
       (select array_agg(t2.lang) from article_translations t2 where t2.article_id = a.id and t2.status = 'published') as langs,
       (select t3.slug from article_translations t3 where t3.article_id = a.id and t3.lang <> t.lang and t3.status = 'published') as other_slug,
       (select slug from categories c where c.id = a.category_id) as category
     from article_translations t join articles a on a.id = t.article_id
     where t.lang = $1 and t.slug = $2 and t.status = 'published' and a.status in ('published','corrected','withdrawn')`,
    [lang, slug.normalize('NFC')]);
  return rows[0] ?? null;
});

export type FeedItem = { article_id?: string; reactions?: number; comments?: number; views?: number; score?: number; format: string; title: string; summary: string | null; slug: string; lang: Lang; published_at: string; category: string | null ; cover_id?: string | null; };

export const latest = (lang: Lang, fmt?: string) => q<FeedItem>(
  `select a.id as article_id, a.format, a.cover_media_id as cover_id, (select count(*) from reactions r where r.article_id = a.id)::int as reactions, (select count(*) from comments c where c.article_id = a.id and c.status = 'visible')::int as comments, (select count(*) from analytics_events e where e.article_id = a.id and e.kind = 'view')::int as views,
       ((select count(*) from analytics_events e where e.article_id = a.id and e.kind = 'view') + 3 * (select count(*) from reactions r where r.article_id = a.id) + 2 * (select count(*) from comments c where c.article_id = a.id and c.status = 'visible') + 1) / power(extract(epoch from (now() - a.published_at)) / 3600 + 2, 1.5) as score, t.title, t.summary, t.slug, t.lang, a.published_at,
     (select case when t.lang = 'te' then c.name_te else c.name_en end from categories c where c.id = a.category_id) as category
   from article_translations t join articles a on a.id = t.article_id
   where t.lang = $1 and t.status = 'published' and a.status in ('published','corrected') and ($2::text is null or a.format = $2)
   order by a.published_at desc limit 20`, [lang, fmt ?? null]);

export const search = (term: string, lang: Lang) => q<FeedItem>(
  `select a.id as article_id, a.format, a.cover_media_id as cover_id, (select count(*) from reactions r where r.article_id = a.id)::int as reactions, (select count(*) from comments c where c.article_id = a.id and c.status = 'visible')::int as comments, (select count(*) from analytics_events e where e.article_id = a.id and e.kind = 'view')::int as views,
       ((select count(*) from analytics_events e where e.article_id = a.id and e.kind = 'view') + 3 * (select count(*) from reactions r where r.article_id = a.id) + 2 * (select count(*) from comments c where c.article_id = a.id and c.status = 'visible') + 1) / power(extract(epoch from (now() - a.published_at)) / 3600 + 2, 1.5) as score, t.title, t.summary, t.slug, t.lang, a.published_at,
     (select case when t.lang = 'te' then c.name_te else c.name_en end from categories c where c.id = a.category_id) as category
   from article_translations t join articles a on a.id = t.article_id
   where t.lang = $2 and t.status = 'published' and a.status in ('published','corrected')
     and (to_tsvector('simple', t.title || ' ' || coalesce(t.summary, '')) @@ plainto_tsquery('simple', $1)
          or strpos(lower(t.title), lower($1)) > 0 or t.title % $1 or exists (select 1 from unnest(t.tags) tg where tg = lower($1)))
   order by greatest(similarity(t.title, $1), ts_rank(to_tsvector('simple', t.title), plainto_tsquery('simple', $1))) desc, a.published_at desc
   limit 30`, [term.normalize('NFC').slice(0, 100), lang]);

export const activeCategories = () => q<{ id: number; slug: string; name_en: string; name_te: string }>(
  'select id, slug, name_en, name_te from categories where active order by sort_order');

/** Personalised feed: the reader's interest categories first, at most 4 stories per category (diversity). */
export const forYou = (lang: Lang, userId: string, fmt?: string) => q<FeedItem>(
  `select * from (
     select a.id as article_id, a.format, a.cover_media_id as cover_id, (select count(*) from reactions r where r.article_id = a.id)::int as reactions, (select count(*) from comments c where c.article_id = a.id and c.status = 'visible')::int as comments, (select count(*) from analytics_events e where e.article_id = a.id and e.kind = 'view')::int as views,
       ((select count(*) from analytics_events e where e.article_id = a.id and e.kind = 'view') + 3 * (select count(*) from reactions r where r.article_id = a.id) + 2 * (select count(*) from comments c where c.article_id = a.id and c.status = 'visible') + 1) / power(extract(epoch from (now() - a.published_at)) / 3600 + 2, 1.5) as score, t.title, t.summary, t.slug, t.lang, a.published_at,
       (select case when t.lang = 'te' then c.name_te else c.name_en end from categories c where c.id = a.category_id) as category,
       exists (select 1 from user_interests ui where ui.user_id = $2::uuid and ui.category_id = a.category_id) as interest,
       row_number() over (partition by a.category_id order by a.published_at desc) as rn
     from article_translations t join articles a on a.id = t.article_id
     where t.lang = $1 and t.status = 'published' and a.status in ('published','corrected')
       and ($3::text is null or a.format = $3) and a.published_at > now() - interval '14 days') x
   where x.rn <= 4
   order by x.interest desc, x.score desc, x.published_at desc limit 30`, [lang, userId, fmt ?? null]);
