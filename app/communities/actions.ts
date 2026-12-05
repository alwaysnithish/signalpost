'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { q } from '@/lib/db';
import { getUser, requireRole } from '@/lib/auth';
import { allow } from '@/lib/ratelimit';
import { needsHold } from '@/lib/moderation';
import { audit } from '@/lib/audit';

const UUID = /^[0-9a-f-]{36}$/;
const SLUG = /^[a-z0-9-]{3,40}$/;

export async function toggleMembership(fd: FormData) {
  const u = await getUser();
  if (!u) redirect('/login');
  const id = String(fd.get('id') ?? ''), slug = String(fd.get('slug') ?? '');
  if (!UUID.test(id) || !SLUG.test(slug)) return;
  if (fd.get('joined') === '1') await q('delete from community_members where community_id = $1::uuid and user_id = $2::uuid', [id, u.id]);
  else await q('insert into community_members(community_id, user_id) values ($1::uuid, $2::uuid) on conflict do nothing', [id, u.id]);
  revalidatePath(`/communities/${slug}`);
}

export async function postToCommunity(fd: FormData) {
  const u = await getUser();
  if (!u) redirect('/login');
  const id = String(fd.get('id') ?? ''), slug = String(fd.get('slug') ?? ''), body = String(fd.get('body') ?? '').trim();
  if (!UUID.test(id) || !SLUG.test(slug) || !body || body.length > 1000) return;
  if (!(await allow(`cpost:${u.id}`, 10, 60))) return;
  const blocked = (await q<{ value: string[] }>("select value from settings where key = 'blocked_terms'"))[0]?.value ?? [];
  await q(
    `insert into community_posts(community_id, user_id, body, status)
     select $1::uuid, $2::uuid, $3::text, $4::text
     where exists (select 1 from community_members where community_id = $1::uuid and user_id = $2::uuid)`,
    [id, u.id, body, needsHold(body, Array.isArray(blocked) ? blocked : []) ? 'held' : 'visible']);
  revalidatePath(`/communities/${slug}`);
}

export async function createCommunity(fd: FormData) {
  const u = await requireRole('admin');
  const slug = String(fd.get('slug') ?? '').toLowerCase().trim(), name = String(fd.get('name') ?? '').trim().slice(0, 80);
  const kind = String(fd.get('kind') ?? ''), description = String(fd.get('description') ?? '').trim().slice(0, 300);
  if (!SLUG.test(slug) || !name || !['locality', 'topic'].includes(kind)) return;
  await q('insert into communities(slug, name, kind, description) values ($1, $2, $3, $4) on conflict (slug) do nothing', [slug, name, kind, description || null]);
  await audit(u.id, 'community.create', slug);
  revalidatePath('/communities');
}
