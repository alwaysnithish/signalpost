'use server';
import { revalidatePath } from 'next/cache';
import { q } from '@/lib/db';
import { invalidateFeeds } from '@/lib/feedCache';
import { requireRole } from '@/lib/auth';
import { can } from '@/lib/policy';
import { audit } from '@/lib/audit';

const UUID = /^[0-9a-f-]{36}$/;
/** A correction changes a published story's status to "corrected" and is shown on the story. An update note is shown without changing status. */
export async function addCorrection(fd: FormData) {
  const u = await requireRole('editor', 'publisher', 'admin');
  if (!can(u.roles, 'correction.manage')) return;
  const id = String(fd.get('id') ?? ''), kind = String(fd.get('kind') ?? ''), note = String(fd.get('note') ?? '').trim();
  if (!UUID.test(id) || !['correction', 'update'].includes(kind) || note.length < 5 || note.length > 1000) return;
  const a = (await q<{ status: string }>('select status from articles where id = $1::uuid', [id]))[0];
  if (!a || !['published', 'corrected'].includes(a.status)) return;
  await q('insert into article_corrections(article_id, kind, note, created_by) values ($1::uuid, $2, $3, $4::uuid)', [id, kind, note, u.id]);
  if (kind === 'correction' && a.status === 'published') await q("select transition_article($1::uuid, 'correct', 'corrected', $2::uuid, null)", [id, u.id]);
  await audit(u.id, `article.${kind}`, id);
  revalidatePath('/'); revalidatePath('/te'); invalidateFeeds();
}
