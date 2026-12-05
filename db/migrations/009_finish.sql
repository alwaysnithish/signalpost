create table user_hidden (
  user_id uuid not null references users on delete cascade,
  article_id uuid not null references articles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, article_id)
);
create table article_corrections (
  id bigserial primary key,
  article_id uuid not null references articles on delete cascade,
  kind text not null check (kind in ('correction','update')),
  note text not null check (char_length(note) between 5 and 1000),
  created_by uuid references users on delete set null,
  created_at timestamptz not null default now()
);
create index on article_corrections (article_id, created_at);
create table media_variants (
  media_id uuid not null references media_assets on delete cascade,
  width int not null,
  format text not null check (format in ('webp','avif')),
  storage_key text unique not null,
  watermarked boolean not null,
  primary key (media_id, width, format)
);
create table support_evidence (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references support_requests on delete cascade,
  storage_key text unique not null,
  mime text not null check (mime in ('application/pdf','image/jpeg','image/png')),
  bytes int not null check (bytes > 0),
  created_at timestamptz not null default now()
);
insert into settings(key, value) values ('watermark_enabled', 'true'), ('watermark_text', '"SignalPost"') on conflict (key) do nothing;
