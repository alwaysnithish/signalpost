-- Direct browser-to-R2 uploads: the final public URL is kept on the media record.
alter table media_assets add column if not exists public_url text;
alter table media_assets add column if not exists storage text not null default 'local' check (storage in ('local','r2'));
create unique index if not exists media_assets_public_url_key on media_assets (public_url) where public_url is not null;

-- One row per presigned upload. /api/upload/complete only registers a file that this user was given a URL for,
-- once, and after the stored object has been checked.
create table if not exists upload_intents (
  key text primary key,
  user_id uuid not null references users on delete cascade,
  content_type text not null,
  size_bytes bigint,
  filename text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  completed_at timestamptz
);
create index if not exists upload_intents_user on upload_intents (user_id, created_at desc);
