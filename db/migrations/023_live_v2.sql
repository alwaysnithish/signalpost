-- Live events for any kind of story (news, sport, politics, entertainment, weather, events), not only cricket.
-- The score board stays as an optional extra for sport; the timeline is the heart of an event.
alter table live_events add column if not exists summary text check (summary is null or char_length(summary) <= 300);
alter table live_events add column if not exists started_at timestamptz;
alter table live_events add column if not exists ended_at timestamptz;
alter table live_events alter column sport set default 'news';
update live_events set started_at = created_at where started_at is null and status <> 'scheduled';
update live_events set ended_at = coalesce(ended_at, created_at) where status = 'ended' and ended_at is null;

alter table live_updates add column if not exists kind text not null default 'update' check (kind in ('update', 'key', 'breaking'));
alter table live_updates add column if not exists media_id uuid references media_assets on delete set null;
alter table live_updates add column if not exists pinned boolean not null default false;
alter table live_updates drop constraint if exists live_updates_body_check;
alter table live_updates add constraint live_updates_body_check check (char_length(body) between 1 and 1000);
create index if not exists live_events_status_idx on live_events (status, created_at desc);
create index if not exists live_updates_pinned_idx on live_updates (event_id) where pinned;
