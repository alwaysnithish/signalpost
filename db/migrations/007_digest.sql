create table digests (
  id uuid primary key default gen_random_uuid(),
  digest_date date not null unique,
  created_by uuid references users on delete set null,
  published_at timestamptz not null default now()
);
create table digest_items (
  digest_id uuid not null references digests on delete cascade,
  article_id uuid not null references articles on delete cascade,
  position int not null,
  primary key (digest_id, article_id)
);
create index on digest_items (digest_id, position);

-- Builds today's digest once: the newest stories of the last 24 hours, up to `digest_per_category` per category.
-- Settings (digest_time, timezone, digest_per_category) are admin-editable. Returns null when it is too early,
-- when today's digest already exists, or when there are no stories. Safe to call repeatedly.
create function build_digest(p_actor uuid default null, p_force boolean default false) returns uuid language plpgsql as $$
declare tz text; t time; per int; d date; v_id uuid;
begin
  tz := coalesce((select value #>> '{}' from settings where key = 'timezone'), 'Asia/Kolkata');
  t := coalesce((select (value #>> '{}')::time from settings where key = 'digest_time'), '21:00');
  per := coalesce((select (value #>> '{}')::int from settings where key = 'digest_per_category'), 5);
  d := (now() at time zone tz)::date;
  if not p_force and (now() at time zone tz)::time < t then return null; end if;
  if exists (select 1 from digests where digest_date = d) then return null; end if;
  insert into digests(digest_date, created_by) values (d, p_actor) returning id into v_id;
  insert into digest_items(digest_id, article_id, position)
    select v_id, x.aid, row_number() over (order by x.sort_order, x.rn)
    from (select a.id as aid, c.sort_order, row_number() over (partition by a.category_id order by a.published_at desc) as rn
          from articles a join categories c on c.id = a.category_id
          where a.status in ('published','corrected') and a.published_at > now() - interval '24 hours') x
    where x.rn <= per;
  if not exists (select 1 from digest_items where digest_id = v_id) then
    delete from digests where id = v_id; return null;
  end if;
  return v_id;
end $$;
