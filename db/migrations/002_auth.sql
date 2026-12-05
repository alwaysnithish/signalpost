alter table users add column password_hash text;
create table oauth_accounts (
  provider text not null, provider_id text not null,
  user_id uuid not null references users on delete cascade,
  primary key (provider, provider_id)
);
create table sessions (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index on sessions (expires_at);
create index on sessions (user_id);
create table auth_tokens (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  kind text not null check (kind in ('reset')),
  expires_at timestamptz not null,
  used_at timestamptz
);
create table rate_limits (key text primary key, count int not null, window_start timestamptz not null);
create table audit_logs (
  id bigserial primary key,
  actor_id uuid references users on delete set null,
  action text not null, target text, meta jsonb,
  created_at timestamptz not null default now()
);
create index on audit_logs (created_at desc);
