alter table articles add column scheduled_at timestamptz;
alter table articles add column scheduled_by uuid references users;

create table publication_events (
  id bigserial primary key,
  article_id uuid not null references articles on delete cascade,
  actor_id uuid references users on delete set null,
  action text not null,
  meta jsonb,
  created_at timestamptz not null default now()
);
create index on publication_events (article_id, created_at);

create table short_links (
  code text primary key check (code ~ '^[a-z0-9]{4,12}$'),
  article_id uuid not null references articles on delete cascade,
  created_by uuid references users on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on short_links (article_id);
create table short_link_clicks (
  id bigserial primary key,
  code text not null references short_links on delete cascade,
  at timestamptz not null default now(),
  ref text
);
create index on short_link_clicks (code, at);

-- IP fields are only stored when the reader accepted analytics, and are wiped after 30 days (db:cleanup).
create table analytics_events (
  id bigserial primary key,
  at timestamptz not null default now(),
  article_id uuid references articles on delete cascade,
  kind text not null check (kind in ('view','read','share')),
  visitor text,
  ip_masked text, ip_hash text,
  country text, region text, city text,
  device text, ref text
);
create index on analytics_events (at);
create index on analytics_events (article_id, at);

-- One atomic, idempotent state change. Counts are assigned on first publication only.
create function transition_article(p uuid, p_action text, p_to text, p_actor uuid, p_at timestamptz default null)
returns void language plpgsql as $$
declare a articles;
begin
  select * into a from articles where id = p for update;
  if not found then raise exception 'article not found'; end if;
  if a.status = p_to then return; end if;
  if p_to = 'published' then
    perform assign_counts(p);
    update articles set status = 'published', published_by = p_actor, published_at = coalesce(published_at, now()), updated_at = now() where id = p;
    update article_translations set status = 'published', updated_at = now() where article_id = p and status in ('approved','scheduled');
  elsif p_to = 'approved' then
    update articles set status = 'approved', approved_by = p_actor, updated_at = now() where id = p;
    update article_translations set status = 'approved', updated_at = now() where article_id = p and status = 'review';
  elsif p_to = 'scheduled' then
    update articles set status = 'scheduled', scheduled_at = p_at, scheduled_by = p_actor, updated_at = now() where id = p;
    update article_translations set status = 'scheduled', updated_at = now() where article_id = p and status = 'approved';
  elsif p_to = 'review' then
    update articles set status = 'review', updated_at = now() where id = p;
    update article_translations set status = 'review', updated_at = now() where article_id = p and status = 'draft';
  elsif p_to = 'draft' then
    update articles set status = 'draft', approved_by = null, updated_at = now() where id = p;
    update article_translations set status = 'draft', updated_at = now() where article_id = p and status in ('review','approved');
  else
    update articles set status = p_to, updated_at = now() where id = p;
    update article_translations set status = p_to, updated_at = now() where article_id = p and p_to in ('withdrawn','removed');
  end if;
  insert into publication_events(article_id, actor_id, action, meta) values (p, p_actor, p_action, jsonb_build_object('from', a.status, 'to', p_to, 'at', p_at));
end $$;

create function publish_due() returns int language plpgsql as $$
declare r record; n int := 0;
begin
  for r in select id, scheduled_by from articles where status = 'scheduled' and scheduled_at <= now() order by scheduled_at for update skip locked loop
    perform transition_article(r.id, 'publish', 'published', r.scheduled_by);
    n := n + 1;
  end loop;
  return n;
end $$;
