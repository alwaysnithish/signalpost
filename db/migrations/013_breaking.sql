-- Site-wide breaking-news banner. One row per alert; the newest unexpired row is shown.
create table if not exists breaking_news (
  id bigserial primary key,
  text text not null check (char_length(text) between 1 and 160),
  href text check (href is null or href ~ '^/[^/]'),
  created_by uuid references users on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists breaking_news_active on breaking_news (expires_at desc);
