'use server';
import { revalidatePath } from 'next/cache';
import { randomBytes } from 'node:crypto';
import { q } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { can } from '@/lib/policy';
import { normalizeSlug } from '@/lib/slug';
import { audit } from '@/lib/audit';
import { notifyAll } from '@/lib/notify';

const UUID = /^[0-9a-f-]{36}$/;
import { TOPICS } from '@/lib/liveTopics';
const back = (slug?: string) => { revalidatePath('/live'); revalidatePath('/studio/live'); revalidatePath('/'); if (slug) revalidatePath(`/live/${slug}`); };
const clean = (v: FormDataEntryValue | null, n = 40) => String(v ?? '').trim().slice(0, n);

export async function createEvent(fd: FormData) {
  const u = await requireRole('publisher', 'admin');
  if (!can(u.roles, 'live.manage')) return;
  const title = clean(fd.get('title'), 120);
  if (!title) return;
  const topic = TOPICS.includes(String(fd.get('topic')) as never) ? String(fd.get('topic')) : 'news';
  const summary = clean(fd.get('summary'), 300) || null;
  const later = fd.get('when') === 'later';
  const slug = (normalizeSlug(title).slice(0, 50) || 'live') + '-' + randomBytes(2).toString('hex');
  await q(`insert into live_events(slug, title, sport, summary, status, started_at, created_by) values ($1, $2, $3, $4, $5, ${later ? 'null' : 'now()'}, $6::uuid)`,
    [slug, title, topic, summary, later ? 'scheduled' : 'live', u.id]);
  await audit(u.id, 'live.create', slug);
  if (!later) await notifyAll('live', `Live now: ${title}`, `/live/${slug}`);
  back(slug);
}

export async function startEvent(fd: FormData) {
  const u = await requireRole('publisher', 'admin');
  if (!can(u.roles, 'live.manage')) return;
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) return;
  const r = (await q<{ slug: string; title: string }>("update live_events set status = 'live', started_at = now() where id = $1::uuid and status = 'scheduled' returning slug, title", [id]))[0];
  if (r) { await audit(u.id, 'live.start', id); await notifyAll('live', `Live now: ${r.title}`, `/live/${r.slug}`); }
  back(r?.slug);
}

export async function addUpdate(fd: FormData) {
  const u = await requireRole('writer', 'publisher', 'admin');
  const id = String(fd.get('id') ?? ''), body = clean(fd.get('body'), 1000);
  const kind = ['update', 'key', 'breaking'].includes(String(fd.get('kind'))) ? String(fd.get('kind')) : 'update';
  const media = String(fd.get('media_id') ?? '');
  if (!UUID.test(id) || !body) return;
  await q(`insert into live_updates(event_id, body, kind, media_id)
           select $1::uuid, $2::text, $3::text, (select m.id from media_assets m where m.id = nullif($4, '')::uuid)
           where exists (select 1 from live_events where id = $1::uuid and status = 'live')`, [id, body, kind, UUID.test(media) ? media : '']);
  await audit(u.id, 'live.update', id);
  back();
}

export async function pinUpdate(fd: FormData) {
  await requireRole('publisher', 'admin');
  const id = Number(fd.get('update_id')), ev = String(fd.get('id') ?? '');
  if (!Number.isInteger(id) || !UUID.test(ev)) return;
  await q('update live_updates set pinned = (not pinned) where id = $1::bigint and event_id = $2::uuid', [id, ev]);
  await q('update live_updates set pinned = false where event_id = $2::uuid and id <> $1::bigint', [id, ev]);
  back();
}

export async function deleteUpdate(fd: FormData) {
  await requireRole('publisher', 'admin');
  const id = Number(fd.get('update_id')), ev = String(fd.get('id') ?? '');
  if (!Number.isInteger(id) || !UUID.test(ev)) return;
  await q('delete from live_updates where id = $1::bigint and event_id = $2::uuid', [id, ev]);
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
  await q(status === 'ended' ? "update live_events set status = 'ended', ended_at = now() where id = $1::uuid" : "update live_events set status = 'live', ended_at = null where id = $1::uuid", [id]);
  await audit(u.id, 'live.status', id, { status });
  back();
}

// Only an ended event can be deleted, so a running one is never removed by accident. Its timeline goes with it.
export async function deleteEvent(fd: FormData) {
  const u = await requireRole('publisher', 'admin');
  if (!can(u.roles, 'live.manage')) return;
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) return;
  const r = await q<{ slug: string }>("delete from live_events where id = $1::uuid and status = 'ended' returning slug", [id]);
  if (r[0]) await audit(u.id, 'live.delete', r[0].slug);
  back(r[0]?.slug);
}
