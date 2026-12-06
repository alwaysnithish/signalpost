'use server';
import { revalidatePath } from 'next/cache';
import { q } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { can } from '@/lib/policy';
import { audit } from '@/lib/audit';

const HOURS = [1, 3, 12, 24];
export async function postBreaking(fd: FormData) {
  const u = await requireRole('publisher', 'admin');
  if (!can(u.roles, 'article.publish')) return;
  const text = String(fd.get('text') ?? '').trim().slice(0, 160);
  let href: string | null = String(fd.get('href') ?? '').trim();
  if (!/^\/[^/]/.test(href)) href = null; // internal links only
  const h = Number(fd.get('hours'));
  if (!text) return;
  await q("insert into breaking_news(text, href, created_by, expires_at) values ($1, $2, $3::uuid, now() + make_interval(hours => $4::int))", [text, href, u.id, HOURS.includes(h) ? h : 3]);
  await audit(u.id, 'breaking.post', text.slice(0, 60));
  revalidatePath('/studio/breaking');
}
export async function endBreaking(fd: FormData) {
  const u = await requireRole('publisher', 'admin');
  if (!can(u.roles, 'article.publish')) return;
  const id = Number(fd.get('id'));
  if (!Number.isInteger(id)) return;
  await q('update breaking_news set expires_at = now() where id = $1::bigint and expires_at > now()', [id]);
  await audit(u.id, 'breaking.end', String(id));
  revalidatePath('/studio/breaking');
}
