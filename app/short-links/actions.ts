'use server';
import { randomBytes } from 'node:crypto';
import { redirect } from 'next/navigation';
import { q } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { parsePublicId } from '@/lib/verify';

export async function createShortLink(fd: FormData) {
  await requireRole('writer', 'editor', 'publisher', 'admin');
  const n = parsePublicId(String(fd.get('id') ?? ''));
  if (!n) redirect('/short-links?error=' + encodeURIComponent('Enter a story ID like RS-000123.'));
  const a = (await q<{ id: string }>("select id from articles where public_id = $1::bigint and status in ('published','corrected')", [n]))[0];
  if (!a) redirect('/short-links?error=' + encodeURIComponent('That story is not published.'));
  let code = (await q<{ code: string }>('select code from short_links where article_id = $1::uuid and active limit 1', [a.id]))[0]?.code;
  if (!code) {
    code = randomBytes(4).toString('hex');
    await q('insert into short_links(code, article_id) values ($1, $2::uuid)', [code, a.id]);
  }
  redirect('/short-links?code=' + code);
}
