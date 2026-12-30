-- 1. The feed filters "Photos" and "Videos" must find every post that CONTAINS a picture or a video, whatever its format (article, quick take, live...).
--    These two columns are worked out by the database itself from the post text, so they are always right and need no code to keep in step.
alter table article_translations add column if not exists has_image boolean generated always as (body_html ~* '<img[ >]') stored;
alter table article_translations add column if not exists has_video boolean generated always as (body_html ~* '<video[ >]|<iframe[^>]*(youtube|youtu\.be|vimeo|dailymotion|loom\.com|tiktok)') stored;
create index if not exists article_translations_has_image_idx on article_translations (article_id) where has_image;
create index if not exists article_translations_has_video_idx on article_translations (article_id) where has_video;

-- 2. Alerts are erased after they are read and only the last 10 are kept, so "was this already announced?" needs its own small record.
create table if not exists notified (
  kind       text        not null,
  link       text        not null,
  created_at timestamptz not null default now(),
  primary key (kind, link)
);
