create table comments (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references articles on delete cascade,
  user_id uuid not null references users on delete cascade,
  parent_id uuid references comments on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  status text not null default 'visible' check (status in ('visible','held','removed')),
  created_at timestamptz not null default now()
);
create index on comments (article_id, created_at);
create index on comments (status) where status = 'held';
create table reports (
  id bigserial primary key,
  comment_id uuid not null references comments on delete cascade,
  user_id uuid not null references users on delete cascade,
  reason text not null check (char_length(reason) <= 300),
  created_at timestamptz not null default now(),
  unique (comment_id, user_id)
);
create table moderation_actions (
  id bigserial primary key,
  comment_id uuid not null references comments on delete cascade,
  actor_id uuid references users on delete set null,
  action text not null,
  created_at timestamptz not null default now()
);
