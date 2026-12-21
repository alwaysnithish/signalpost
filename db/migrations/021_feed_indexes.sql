-- Faster feeds, search and "rising now" as the number of posts grows. Every statement is safe to run more than once.
create index if not exists articles_feed_idx on articles (published_at desc) where status in ('published', 'corrected');
create index if not exists article_translations_feed_idx on article_translations (article_id, lang) where status = 'published';
create index if not exists article_translations_title_trgm on article_translations using gin (title gin_trgm_ops);
create index if not exists analytics_events_view_idx on analytics_events (at desc, article_id) where kind = 'view';
create index if not exists media_variants_media_idx on media_variants (media_id);
