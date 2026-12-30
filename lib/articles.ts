import { cache } from 'react';
import { q } from './db';
import type { Lang, FeedLang } from './config';
import { cachedFeed } from './feedCache';

export type ArticleView = {
  reactions?: number; comments?: number;
  id: string; public_id: number; status: string; published_at: string | null; updated_at: string;
  title: string; summary: string | null; body_html: string; lang: Lang; slug: string; tags: string[];
  langs: Lang[]; other_slug: string | null; category: string | null; cover_id: string | null; cover_url?: string | null;
  seo_title?: string | null; seo_description?: string | null; og_media_id?: string | null;
};

export const getBySlug = cache(async (lang: Lang, slug: string): Promise<ArticleView | null> => {
  const rows = await q<ArticleView>(
    `select a.id, a.public_id, a.status, a.published_at, a.updated_at, a.cover_media_id as cover_id, (select m.public_url from media_assets m where m.id = a.cover_media_id) as cover_url, (select v.duration_s from media_assets v where v.poster_id = a.cover_media_id and v.duration_s is not null limit 1) as video_secs, (select v.id from media_assets v where v.poster_id = a.cover_media_id and v.duration_s is not null limit 1) as video_id, (t.body_html like '%data-poll-id%') as has_poll, (select jsonb_agg(m[1]) from (select * from regexp_matches(t.body_html, '<(?:img|video|iframe)[ >][^>]*>', 'g') as m limit 8) s) as media_tags, t.title, t.summary, t.body_html, t.seo_title, t.seo_description, t.og_media_id, t.lang, t.slug, t.tags,
       (select array_agg(t2.lang) from article_translations t2 where t2.article_id = a.id and t2.status = 'published') as langs,
       (select t3.slug from article_translations t3 where t3.article_id = a.id and t3.lang <> t.lang and t3.status = 'published') as other_slug,
       (select slug from categories c where c.id = a.category_id) as category
     from article_translations t join articles a on a.id = t.article_id
     where t.lang = $1 and t.slug = $2 and t.status = 'published' and a.status in ('published','corrected','withdrawn')`,
    [lang, slug.normalize('NFC')]);
  return rows[0] ?? null;
});

export type FeedItem = { article_id?: string; public_id?: number | string; reactions?: number; comments?: number; views?: number; score?: number; format: string; title: string; summary: string | null; slug: string; lang: Lang; published_at: string; category: string | null ; cover_id?: string | null; cover_url?: string | null; video_secs?: number | null; video_id?: string | null; has_poll?: boolean; media_tags?: string[] | null; };


/** One row per post. With lang = 'all' a post written in either language appears once (English wins if both exist). */
/** Format filter. Photos = posts of the photo format AND every post that contains a picture; Videos = video posts AND every post that contains a video or a video embed. */
const FMT_OK = (p: string) => `(${p}::text is null or (case ${p}::text when 'image' then (a.format = 'image' or t.has_image) when 'video' then (a.format = 'video' or t.has_video) else a.format = ${p}::text end))`;
const LANG_OK = (p: string) => `(case when ${p}::text = 'all' then t.lang = (select t2.lang from article_translations t2 where t2.article_id = a.id and t2.status = 'published' order by (t2.lang = 'en') desc limit 1) else t.lang = ${p}::text end)`;

const latestQuery = (lang: FeedLang, fmt?: string, before?: string | null) => q<FeedItem>(
  `select a.id as article_id, a.public_id, a.format, a.cover_media_id as cover_id, (select m.public_url from media_assets m where m.id = a.cover_media_id) as cover_url, (select v.duration_s from media_assets v where v.poster_id = a.cover_media_id and v.duration_s is not null limit 1) as video_secs, (select v.id from media_assets v where v.poster_id = a.cover_media_id and v.duration_s is not null limit 1) as video_id, (t.body_html like '%data-poll-id%') as has_poll, (select jsonb_agg(m[1]) from (select * from regexp_matches(t.body_html, '<(?:img|video|iframe)[ >][^>]*>', 'g') as m limit 8) s) as media_tags, (select count(*) from reactions r where r.article_id = a.id)::int as reactions,
      (select count(*) from comments c where c.article_id = a.id and c.status = 'visible')::int as comments, (select count(*) from comments c where c.article_id = a.id and c.status = 'visible')::int as comments, (select count(*) from analytics_events e where e.article_id = a.id and e.kind = 'view')::int as views,
       ((select count(*) from analytics_events e where e.article_id = a.id and e.kind = 'view') + 3 * (select count(*) from reactions r where r.article_id = a.id) + 2 * (select count(*) from comments c where c.article_id = a.id and c.status = 'visible') + 1) / power(extract(epoch from (now() - a.published_at)) / 3600 + 2, 1.5) as score, t.title, t.summary, t.slug, t.lang, a.published_at,
     (select c.name_en from categories c where c.id = a.category_id) as category
   from article_translations t join articles a on a.id = t.article_id
   where ${LANG_OK('$1')} and t.status = 'published' and a.status in ('published','corrected') and ${FMT_OK('$2')} and ($3::timestamptz is null or a.published_at < $3::timestamptz)
   order by a.published_at desc limit 20`, [lang, fmt ?? null, before ?? null]);

/** Homepage "Latest": cached for FEED_TTL seconds, cleared the moment a post changes. */
export const latest = cachedFeed('latest', latestQuery);

export const search = (term: string, lang: FeedLang) => q<FeedItem>(
  `select a.id as article_id, a.public_id, a.format, a.cover_media_id as cover_id, (select m.public_url from media_assets m where m.id = a.cover_media_id) as cover_url, (select v.duration_s from media_assets v where v.poster_id = a.cover_media_id and v.duration_s is not null limit 1) as video_secs, (select v.id from media_assets v where v.poster_id = a.cover_media_id and v.duration_s is not null limit 1) as video_id, (t.body_html like '%data-poll-id%') as has_poll, (select jsonb_agg(m[1]) from (select * from regexp_matches(t.body_html, '<(?:img|video|iframe)[ >][^>]*>', 'g') as m limit 8) s) as media_tags, (select count(*) from reactions r where r.article_id = a.id)::int as reactions, (select count(*) from comments c where c.article_id = a.id and c.status = 'visible')::int as comments, (select count(*) from analytics_events e where e.article_id = a.id and e.kind = 'view')::int as views,
       ((select count(*) from analytics_events e where e.article_id = a.id and e.kind = 'view') + 3 * (select count(*) from reactions r where r.article_id = a.id) + 2 * (select count(*) from comments c where c.article_id = a.id and c.status = 'visible') + 1) / power(extract(epoch from (now() - a.published_at)) / 3600 + 2, 1.5) as score, t.title, t.summary, t.slug, t.lang, a.published_at,
     (select c.name_en from categories c where c.id = a.category_id) as category
   from article_translations t join articles a on a.id = t.article_id
   where ${LANG_OK('$2')} and t.status = 'published' and a.status in ('published','corrected')
     and (to_tsvector('simple', t.title || ' ' || coalesce(t.summary, '')) @@ plainto_tsquery('simple', $1)
          or strpos(lower(t.title), lower($1)) > 0 or t.title % $1 or exists (select 1 from unnest(t.tags) tg where tg = lower($1)))
   order by greatest(similarity(t.title, $1), ts_rank(to_tsvector('simple', t.title), plainto_tsquery('simple', $1))) desc, a.published_at desc
   limit 30`, [term.normalize('NFC').slice(0, 100), lang]);

export const activeCategories = () => q<{ id: number; slug: string; name_en: string; name_te: string }>(
  'select id, slug, name_en, name_te from categories where active order by sort_order');

/**
 * Ranked feeds. Score = engagement / age^1.35, where engagement weighs reads (2x) and reactions (3x) above views,
 * comments 2x. "For you" multiplies by how much the reader's own behaviour (likes, saves, comments, chosen interests)
 * favours the story's category, then a diversity step down-weights the 2nd, 3rd... story of the same category.
 */
const RANKED = `
  with eng as (
    select a.id,
      count(*) filter (where e.kind = 'view') as v, count(*) filter (where e.kind = 'read') as rd
    from articles a left join analytics_events e on e.article_id = a.id and e.at > now() - interval '72 hours'
    where a.status in ('published','corrected') and a.published_at > now() - make_interval(days => $4::int)
    group by a.id
  ), aff as (
    select category_id, sum(w)::float as w from (
      select a.category_id, 3 as w from reactions r join articles a on a.id = r.article_id where r.user_id = $2::uuid and r.created_at > now() - interval '60 days'
      union all select a.category_id, 4 from saves s join articles a on a.id = s.article_id where s.user_id = $2::uuid and s.created_at > now() - interval '60 days'
      union all select a.category_id, 2 from comments c join articles a on a.id = c.article_id where c.user_id = $2::uuid and c.status = 'visible' and c.created_at > now() - interval '60 days'
      union all select ui.category_id, 5 from user_interests ui where ui.user_id = $2::uuid
    ) z group by category_id
  ), mx as (select greatest(max(w), 1) as m from aff),
  scored as (
    select a.id as article_id, a.public_id, a.format, a.cover_media_id as cover_id, (select m.public_url from media_assets m where m.id = a.cover_media_id) as cover_url, (select v.duration_s from media_assets v where v.poster_id = a.cover_media_id and v.duration_s is not null limit 1) as video_secs, (select v.id from media_assets v where v.poster_id = a.cover_media_id and v.duration_s is not null limit 1) as video_id, (t.body_html like '%data-poll-id%') as has_poll, (select jsonb_agg(m[1]) from (select * from regexp_matches(t.body_html, '<(?:img|video|iframe)[ >][^>]*>', 'g') as m limit 8) s) as media_tags, a.category_id, a.published_at, t.title, t.summary, t.slug, t.lang,
      (select count(*) from reactions r where r.article_id = a.id)::int as reactions,
      (select count(*) from comments c where c.article_id = a.id and c.status = 'visible')::int as comments,
      (select count(*) from analytics_events e where e.article_id = a.id and e.kind = 'view')::int as views,
      (select c.name_en from categories c where c.id = a.category_id) as category,
      ((eng.v + 2 * eng.rd + 3 * (select count(*) from reactions r where r.article_id = a.id) + 2 * (select count(*) from comments c where c.article_id = a.id and c.status = 'visible') + 1)
        / power(extract(epoch from (now() - a.published_at)) / 3600 + 2, 1.35))
        * (1 + 1.5 * coalesce((select w from aff where aff.category_id = a.category_id), 0) / (select m from mx)) as base
    from article_translations t join articles a on a.id = t.article_id join eng on eng.id = a.id
    where ${LANG_OK('$1')} and t.status = 'published' and ${FMT_OK('$3')}
  ), diverse as (
    select *, row_number() over (partition by category_id order by base desc) as rn from scored
  )
  select article_id, public_id, format, cover_id, cover_url, video_secs, video_id, has_poll, media_tags, published_at, title, summary, slug, lang, reactions, comments, views, category, base / (1 + 0.4 * (rn - 1)) as score
  from diverse order by score desc, published_at desc limit 30`;

export const forYou = (lang: FeedLang, userId: string, fmt?: string) => q<FeedItem>(RANKED, [lang, userId, fmt ?? null, 14]);
/** What is hot right now for everyone: last 3 days, no personal weighting. */
const trendingQuery = (lang: FeedLang, fmt?: string) => q<FeedItem>(RANKED, [lang, null, fmt ?? null, 3]);
export const trending = cachedFeed('trending', trendingQuery);

/** If a story's slug was changed, the old address still resolves: returns the current slug to redirect to. */
export const redirectedSlug = cache(async (lang: Lang, slug: string): Promise<string | null> =>
  (await q<{ slug: string }>(
    `select t.slug from slug_redirects r join article_translations t on t.article_id = r.article_id and t.lang = r.lang
     where r.lang = $1 and r.old_slug = $2 and t.status = 'published' limit 1`, [lang, slug.normalize('NFC')]).catch(() => []))[0]?.slug ?? null);

const videosQuery = (lang: FeedLang) => q<FeedItem>(
  `select a.id as article_id, a.public_id, a.format, a.cover_media_id as cover_id,
          (select m.public_url from media_assets m where m.id = a.cover_media_id) as cover_url,
          (select v.duration_s from media_assets v where v.poster_id = a.cover_media_id and v.duration_s is not null limit 1) as video_secs, (select v.id from media_assets v where v.poster_id = a.cover_media_id and v.duration_s is not null limit 1) as video_id, (t.body_html like '%data-poll-id%') as has_poll, (select jsonb_agg(m[1]) from (select * from regexp_matches(t.body_html, '<(?:img|video|iframe)[ >][^>]*>', 'g') as m limit 8) s) as media_tags,
          a.published_at, t.title, t.summary, t.slug, t.lang,
          (select c.name_en from categories c where c.id = a.category_id) as category
   from article_translations t join articles a on a.id = t.article_id
   where ${LANG_OK('$1')} and t.status = 'published' and a.status in ('published','corrected')
     and (a.format = 'video' or t.has_video or exists (select 1 from media_assets v where v.poster_id = a.cover_media_id))
   order by a.published_at desc limit 36`, [lang]);
/** Stories built around a video (the /videos page). Cached like the other shared feeds. */
export const videos = cachedFeed('videos', videosQuery);
