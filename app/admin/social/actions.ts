'use server';
import { revalidatePath } from 'next/cache';
import { q } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { SOCIAL, cleanSocial, refreshSocial, type SocialLinks } from '@/lib/social';

export async function saveSocial(fd: FormData) {
  const u = await requireRole('admin');
  const v: SocialLinks = {};
  for (const s of SOCIAL) { const c = cleanSocial(s.key, String(fd.get(s.key) ?? '')); if (c) v[s.key] = c; }
  await q(`insert into settings(key, value) values ('social_links', $1::jsonb) on conflict (key) do update set value = excluded.value, updated_at = now()`, [JSON.stringify(v)]);
  await audit(u.id, 'settings.social', undefined, v);
  refreshSocial(); revalidatePath('/admin/social');
}
