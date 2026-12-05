alter table users add column email_verified_at timestamptz;
update users set email_verified_at = now() where password_hash is null;
alter table auth_tokens drop constraint auth_tokens_kind_check;
alter table auth_tokens add constraint auth_tokens_kind_check check (kind in ('reset','verify'));

create table user_interests (
  user_id uuid not null references users on delete cascade,
  category_id int not null references categories on delete cascade,
  primary key (user_id, category_id)
);

create table communities (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]{3,40}$'),
  name text not null check (char_length(name) between 1 and 80),
  kind text not null check (kind in ('locality','topic')),
  description text,
  created_at timestamptz not null default now()
);
create table community_members (
  community_id uuid not null references communities on delete cascade,
  user_id uuid not null references users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (community_id, user_id)
);
create table community_posts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities on delete cascade,
  user_id uuid not null references users on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  status text not null default 'visible' check (status in ('visible','held','removed')),
  created_at timestamptz not null default now()
);
create index on community_posts (community_id, created_at desc);

create table notifications (
  id bigserial primary key,
  user_id uuid not null references users on delete cascade,
  kind text not null,
  body text not null,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on notifications (user_id, created_at desc);
create table notification_preferences (
  user_id uuid primary key references users on delete cascade,
  kinds text[] not null default '{reply,digest,community,poll,system}',
  daily_limit int not null default 10 check (daily_limit between 0 and 100)
);

create table live_events (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null check (char_length(title) between 1 and 120),
  sport text not null default 'cricket',
  status text not null default 'live' check (status in ('scheduled','live','ended')),
  score jsonb not null default '{}',
  created_by uuid references users on delete set null,
  created_at timestamptz not null default now()
);
create table live_updates (
  id bigserial primary key,
  event_id uuid not null references live_events on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index on live_updates (event_id, id desc);

create table support_requests (
  id uuid primary key default gen_random_uuid(),
  case_ref text unique not null,
  kind text not null check (kind in ('help','copyright','privacy','legal','other')),
  contact_email text not null,
  url text,
  details text not null check (char_length(details) between 10 and 4000),
  status text not null default 'received' check (status in ('received','under_review','decided')),
  decision text,
  decided_by uuid references users on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create table media_assets (
  id uuid primary key default gen_random_uuid(),
  uploaded_by uuid references users on delete set null,
  storage_key text unique not null,
  mime text not null check (mime in ('image/jpeg','image/png','image/webp')),
  bytes int not null check (bytes > 0),
  alt text,
  created_at timestamptz not null default now()
);

create table ai_usage (
  id bigserial primary key,
  user_id uuid references users on delete set null,
  task text not null,
  created_at timestamptz not null default now()
);
