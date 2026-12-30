'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';

const KINDS = ['reply', 'digest', 'post', 'live', 'system'];
// Opening an alert erases it and takes the reader to what it was about. This is a button (a form), never a link: browsers and Next.js
// prefetch links on screen, which would erase every alert the moment the page loads.
export async function openAlert(fd: FormData) {
  const u = await getUser();
  if (!u) redirect('/login');
  const id = String(fd.get('id') ?? '');
  const row = /^\d{1,18}$/.test(id) ? (await q<{ link: string | null }>('delete from notifications where id = $1::bigint and user_id = $2::uuid returning link', [id, u.id]))[0] : undefined;
  revalidatePath('/notifications');
  redirect(row?.link && row.link.startsWith('/') && !row.link.startsWith('//') ? row.link : '/notifications');
}

// Erase one alert (the X), or all of them.
export async function dismiss(fd: FormData) {
  const u = await getUser();
  if (!u) redirect('/login');
  const id = String(fd.get('id') ?? '');
  if (/^\d{1,18}$/.test(id)) await q('delete from notifications where id = $1::bigint and user_id = $2::uuid', [id, u.id]);
  revalidatePath('/notifications');
}
export async function clearAll() {
  const u = await getUser();
  if (!u) redirect('/login');
  await q('delete from notifications where user_id = $1::uuid', [u.id]);
  revalidatePath('/notifications');
}
export async function savePrefs(fd: FormData) {
  const u = await getUser();
  if (!u) redirect('/login');
  const kinds = fd.getAll('kind').map(String).filter((k) => KINDS.includes(k));
  const limit = Math.min(100, Math.max(0, Number(fd.get('limit')) || 10));
  await q(
    `insert into notification_preferences(user_id, kinds, daily_limit)
     values ($1::uuid, (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text($2::jsonb) as t(x)), $3::int)
     on conflict (user_id) do update set kinds = excluded.kinds, daily_limit = excluded.daily_limit`, [u.id, JSON.stringify(kinds), limit]);
  revalidatePath('/notifications');
}
