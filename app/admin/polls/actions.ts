'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { q } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { audit } from '@/lib/audit';

const done = (m: string): never => { revalidatePath('/polls'); redirect('/admin/polls?msg=' + encodeURIComponent(m)); };
const DAYS: Record<string, number> = { '1': 1, '3': 3, '7': 7 };

export async function createPoll(fd: FormData) {
  const u = await requireRole('admin');
  const question = String(fd.get('question') ?? '').trim();
  const options = String(fd.get('options') ?? '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (question.length < 3 || question.length > 200) done('The question needs 3 to 200 characters.');
  if (options.length < 2 || options.length > 6 || options.some((o) => o.length > 100)) done('Give 2 to 6 options, one per line, up to 100 characters each.');
  const days = DAYS[String(fd.get('days'))];
  const r = await q<{ id: string }>(
    `with p as (insert into polls(question, closes_at, created_by) values ($1, case when $2::int is null then null else now() + make_interval(days => $2::int) end, $3::uuid) returning id)
     insert into poll_options(poll_id, label, position) select p.id, o.label, o.ord from p, jsonb_array_elements_text($4::jsonb) with ordinality as o(label, ord) returning poll_id as id`,
    [question, days ?? null, u.id, JSON.stringify(options)]);
  await audit(u.id, 'poll.create', r[0]?.id);
  done('Poll created.');
}
export async function closePoll(fd: FormData) {
  const u = await requireRole('admin');
  const id = String(fd.get('id') ?? '');
  if (!/^[0-9a-f-]{36}$/.test(id)) done('Invalid poll.');
  await q('update polls set active = false where id = $1::uuid', [id]);
  await audit(u.id, 'poll.close', id);
  done('Poll closed.');
}
