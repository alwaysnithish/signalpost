create table polls (
  id uuid primary key default gen_random_uuid(),
  question text not null check (char_length(question) between 3 and 200),
  closes_at timestamptz,
  active boolean not null default true,
  created_by uuid references users on delete set null,
  created_at timestamptz not null default now()
);
create table poll_options (
  id serial primary key,
  poll_id uuid not null references polls on delete cascade,
  label text not null check (char_length(label) between 1 and 100),
  position int not null default 0,
  unique (id, poll_id)
);
create index on poll_options (poll_id);
-- One vote per person per poll; the composite key guarantees the option belongs to that poll.
create table poll_votes (
  poll_id uuid not null references polls on delete cascade,
  user_id uuid not null references users on delete cascade,
  option_id int not null,
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id),
  foreign key (option_id, poll_id) references poll_options (id, poll_id) on delete cascade
);
