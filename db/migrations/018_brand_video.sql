-- The site name is written "Raw Signal". Update stored defaults only where they still hold the old spelling.
update settings set value = to_jsonb('Raw Signal'::text) where key in ('brand_name', 'watermark_text') and value in (to_jsonb('RawSignal'::text), to_jsonb('SignalPost'::text));

-- Video length (seconds), shown as a badge on video cards.
alter table media_assets add column if not exists duration_s integer check (duration_s is null or duration_s between 0 and 86400);
create index if not exists media_assets_poster_id on media_assets (poster_id) where poster_id is not null;
