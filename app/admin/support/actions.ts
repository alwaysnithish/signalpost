'use server';
import { revalidatePath } from 'next/cache';
import { q } from '@/lib/db';
import { invalidateFeeds } from '@/lib/feedCache';
import { requireRole } from '@/lib/auth';
import { audit } from '@/lib/audit';

const UUID = /^[0-9a-f-]{36}$/;
export async function decideCase(fd: FormData) {
  const u = await requireRole('admin');
  const id = String(fd.get('id') ?? ''), status = String(fd.get('status') ?? '');
  const decision = String(fd.get('decision') ?? '').trim().slice(0, 1000), story = String(fd.get('story') ?? '').trim();
  if (!UUID.test(id) || !['under_review', 'decided'].includes(status)) return;
  if (status === 'decided' && !decision) return;
  await q(
    `update support_requests set status = $2, decision = coalesce(nullif($3, ''), decision), decided_by = $4::uuid,
       decided_at = case when $2 = 'decided' then now() else decided_at end where id = $1::uuid`, [id, status, decision, u.id]);
  if (fd.get('remove') === '1' && /^\d{1,12}$/.test(story)) {
    const a = (await q<{ id: string }>('select id from articles where public_id = $1::bigint', [story]))[0];
    if (a) { await q("select transition_article($1::uuid, 'remove', 'removed', $2::uuid, null)", [a.id, u.id]); invalidateFeeds(); }
  }
  await audit(u.id, 'case.decide', id, { status, removed: fd.get('remove') === '1' });
  revalidatePath('/admin/support');
}
