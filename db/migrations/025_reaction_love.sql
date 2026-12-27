-- Reactions: add "love" next to like, insightful, support, sad, angry. Works for signed-in readers and for visitors without an account.
do $$
declare r record;
begin
  for r in select conrelid::regclass as t, conname from pg_constraint
           where contype = 'c' and conrelid in ('reactions'::regclass, 'guest_reactions'::regclass) and pg_get_constraintdef(oid) like '%insightful%'
  loop execute format('alter table %s drop constraint %I', r.t, r.conname); end loop;
end $$;
alter table reactions add constraint reactions_kind_check check (kind in ('like', 'love', 'insightful', 'support', 'sad', 'angry'));
alter table guest_reactions add constraint guest_reactions_kind_check check (kind in ('like', 'love', 'insightful', 'support', 'sad', 'angry'));
