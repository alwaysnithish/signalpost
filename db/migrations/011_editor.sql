alter table article_translations add column seo_description text check (char_length(seo_description) <= 320);
create table article_revisions (
  id bigserial primary key,
  article_id uuid not null references articles on delete cascade,
  snapshot jsonb not null,
  created_by uuid references users on delete set null,
  created_at timestamptz not null default now()
);
create index on article_revisions (article_id, created_at desc);
alter table media_assets drop constraint media_assets_mime_check;
alter table media_assets add constraint media_assets_mime_check
  check (mime in ('image/jpeg','image/png','image/webp','video/mp4','video/webm'));
