'use server';
import { redirect } from 'next/navigation';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';

export async function saveInterests(fd: FormData) {
  const u = await getUser();
  if (!u) redirect('/login');
  const ids = fd.getAll('cat').map(String).filter((s) => /^\d{1,6}$/.test(s)).slice(0, 50);
  await q('delete from user_interests where user_id = $1::uuid', [u.id]);
  if (ids.length) await q(
    `insert into user_interests(user_id, category_id)
     select $1::uuid, x::int from jsonb_array_elements_text($2::jsonb) as t(x)
     where exists (select 1 from categories c where c.id = x::int) on conflict do nothing`, [u.id, JSON.stringify(ids)]);
  redirect('/me/interests?saved=1');
}
