'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { q } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { audit } from '@/lib/audit';

const done = (m: string): never => { revalidatePath('/daily-digest'); redirect('/admin/digest?msg=' + encodeURIComponent(m)); };

export async function buildNow() {
  const u = await requireRole('publisher', 'admin');
  const r = await q<{ d: string | null }>('select build_digest($1::uuid, true) as d', [u.id]);
  if (r[0].d) await audit(u.id, 'digest.build', r[0].d);
  done(r[0].d ? 'Digest built and published.' : 'Nothing built: today’s digest already exists, or there were no stories in the last 24 hours.');
}
export async function deleteDigest(fd: FormData) {
  const u = await requireRole('publisher', 'admin');
  const id = String(fd.get('id') ?? '');
  if (!/^[0-9a-f-]{36}$/.test(id)) done('Invalid digest.');
  await q('delete from digests where id = $1::uuid', [id]);
  await audit(u.id, 'digest.delete', id);
  done('Digest deleted. You can build it again.');
}
