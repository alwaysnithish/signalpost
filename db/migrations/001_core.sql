create extension if not exists pg_trgm;
create extension if not exists pgcrypto;

create table settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());

create table users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  display_name text,
  created_at timestamptz not null default now()
);
create table user_roles (
  user_id uuid not null references users on delete cascade,
  role text not null check (role in ('reader','writer','editor','publisher','admin')),
  primary key (user_id, role)
);

create table categories (
  id serial primary key,
  slug text unique not null check (slug ~ '^[a-z0-9-]+$' and slug !~ '^[0-9]+$'),
  name_en text not null,
  name_te text not null,
  sort_order int not null default 0,
  active boolean not null default true,
  cat_counter int not null default 0
);

create sequence global_count_seq;

create table articles (
  id uuid primary key default gen_random_uuid(),
  public_id bigint generated always as identity unique,
  category_id int not null references categories,
  format text not null default 'article',
  author_id uuid not null references users,
  status text not null default 'draft' check (status in
    ('draft','review','approved','scheduled','published','failed','corrected','withdrawn','removed')),
  global_count int unique,
  category_count int,
  approved_by uuid references users,
  published_by uuid references users,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint no_self_approval check (approved_by is null or approved_by <> author_id),
  constraint no_self_publish check (published_by is null or published_by <> author_id)
);

create table article_translations (
  article_id uuid not null references articles on delete cascade,
  lang text not null check (lang in ('en','te')),
  slug text not null check (slug !~ '^[0-9]+$' and slug = normalize(slug, NFC)),
  title text not null,
  summary text,
  body_html text not null default '',
  status text not null default 'draft' check (status in
    ('draft','review','approved','scheduled','published','withdrawn','removed')),
  updated_at timestamptz not null default now(),
  primary key (article_id, lang),
  unique (lang, slug)
);
create index on article_translations using gin (to_tsvector('simple', title || ' ' || coalesce(summary, '')));
create index on article_translations using gin (title gin_trgm_ops);
create index on articles (status, published_at desc);

-- Every category count ever issued. Rows are never deleted, so a count is never reused
-- and old category-count URLs keep redirecting after a category change.
create table category_counts (
  category_id int not null references categories,
  count int not null,
  article_id uuid not null references articles,
  primary key (category_id, count)
);

create function protect_article_ids() returns trigger language plpgsql as $$
begin
  if new.id <> old.id or new.public_id <> old.public_id then
    raise exception 'article id is immutable';
  end if;
  if old.global_count is not null and new.global_count is distinct from old.global_count then
    raise exception 'global count is immutable once assigned';
  end if;
  return new;
end $$;
create trigger articles_protect before update on articles for each row execute function protect_article_ids();

create function assign_counts(p uuid) returns void language plpgsql as $$
declare a articles; n int;
begin
  select * into a from articles where id = p for update;
  if a.global_count is null then
    update articles set global_count = nextval('global_count_seq') where id = p;
  end if;
  if a.category_count is null then
    update categories set cat_counter = cat_counter + 1 where id = a.category_id returning cat_counter into n;
    insert into category_counts values (a.category_id, n, p);
    update articles set category_count = n where id = p;
  end if;
end $$;

create function change_category(p uuid, c int) returns void language plpgsql as $$
begin
  update articles set category_id = c, category_count = null, updated_at = now() where id = p;
  perform assign_counts(p);
end $$;
