'use server';
import { revalidatePath } from 'next/cache';
import { randomBytes } from 'node:crypto';
import { q } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { can } from '@/lib/policy';
import { normalizeSlug } from '@/lib/slug';
import { audit } from '@/lib/audit';

const UUID = /^[0-9a-f-]{36}$/;
const back = () => { revalidatePath('/live'); revalidatePath('/studio/live'); };
const clean = (v: FormDataEntryValue | null, n = 40) => String(v ?? '').trim().slice(0, n);

export async function createEvent(fd: FormData) {
  const u = await requireRole('publisher', 'admin');
  if (!can(u.roles, 'live.manage')) return;
  const title = clean(fd.get('title'), 120);
  if (!title) return;
  const slug = (normalizeSlug(title).slice(0, 50) || 'live') + '-' + randomBytes(2).toString('hex');
  await q("insert into live_events(slug, title, status, created_by) values ($1, $2, 'live', $3::uuid)", [slug, title, u.id]);
  await audit(u.id, 'live.create', slug);
  back();
}
export async function addUpdate(fd: FormData) {
  const u = await requireRole('writer', 'publisher', 'admin');
  const id = String(fd.get('id') ?? ''), body = clean(fd.get('body'), 500);
  if (!UUID.test(id) || !body) return;
  await q("insert into live_updates(event_id, body) select $1::uuid, $2::text where exists (select 1 from live_events where id = $1::uuid and status = 'live')", [id, body]);
  back();
}
export async function setScore(fd: FormData) {
  const u = await requireRole('publisher', 'admin');
  if (!can(u.roles, 'live.manage')) return;
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) return;
  const bat = String(fd.get('batting') ?? '');
  const score = {
    a: { name: clean(fd.get('a_name')), score: clean(fd.get('a_score')), overs: clean(fd.get('a_overs'), 10) },
    b: { name: clean(fd.get('b_name')), score: clean(fd.get('b_score')), overs: clean(fd.get('b_overs'), 10) },
    note: clean(fd.get('note'), 120),
    batting: bat === 'a' || bat === 'b' ? bat : '',
  };
  await q('update live_events set score = $2::jsonb where id = $1::uuid', [id, JSON.stringify(score)]);
  back();
}
export async function setStatus(fd: FormData) {
  const u = await requireRole('publisher', 'admin');
  if (!can(u.roles, 'live.manage')) return;
  const id = String(fd.get('id') ?? ''), status = String(fd.get('status') ?? '');
  if (!UUID.test(id) || !['live', 'ended'].includes(status)) return;
  await q('update live_events set status = $2 where id = $1::uuid', [id, status]);
  await audit(u.id, 'live.status', id, { status });
  back();
}
