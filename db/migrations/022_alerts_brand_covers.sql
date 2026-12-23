-- 1. The site name is RawSignal everywhere it is stored.
update settings set value = to_jsonb('RawSignal'::text)
 where key in ('brand_name', 'watermark_text') and (value::text ~* '"\s*(signal\s?post|raw\s?signal)\s*"');

-- 2. Alerts: new kinds, switched on for everyone who already has saved preferences.
alter table notification_preferences alter column kinds set default '{reply,digest,post,live,system}';
update notification_preferences set kinds = kinds || array_remove(array['post','live']::text[], null) where not (kinds @> array['post','live']);
update notification_preferences set kinds = array_remove(array_remove(kinds, 'community'), 'poll');

-- 3. Posts of every format show their picture or video in the feed: give existing posts a cover from the first media in their text.
update articles a set cover_media_id = x.cid
from (
  select distinct on (t.article_id) t.article_id, coalesce(m.poster_id, m.id) as cid
  from article_translations t
  join media_assets m on m.id::text = (regexp_match(t.body_html, '/media/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})'))[1]
  order by t.article_id, (t.lang = 'en') desc
) x
where a.id = x.article_id and a.cover_media_id is null;
