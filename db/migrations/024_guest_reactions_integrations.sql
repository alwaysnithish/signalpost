-- Reactions without an account: a visitor is a random id kept in a cookie. Saving and commenting still need an account.
create table if not exists guest_reactions (
  visitor    text        not null,
  article_id uuid        not null references articles on delete cascade,
  kind       text        not null check (kind in ('like', 'insightful', 'support', 'sad', 'angry')),
  created_at timestamptz not null default now(),
  primary key (visitor, article_id)
);
create index if not exists guest_reactions_article_idx on guest_reactions (article_id, kind);
