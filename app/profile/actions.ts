'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { q } from '@/lib/db';
import { getUser } from '@/lib/auth';

export async function saveName(fd: FormData) {
  const u = await getUser();
  if (!u) redirect('/login');
  const name = String(fd.get('name') ?? '').trim().slice(0, 80);
  await q('update users set display_name = $2 where id = $1::uuid', [u.id, name || null]);
  revalidatePath('/profile');
  redirect('/profile?saved=1');
}
