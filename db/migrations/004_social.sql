create table reactions (
  user_id uuid not null references users on delete cascade,
  article_id uuid not null references articles on delete cascade,
  kind text not null check (kind in ('like','insightful','support','sad','angry')),
  created_at timestamptz not null default now(),
  primary key (user_id, article_id)
);
create index on reactions (article_id, kind);
create table saves (
  user_id uuid not null references users on delete cascade,
  article_id uuid not null references articles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, article_id)
);
