'use server';
import { revalidatePath } from 'next/cache';
import { q } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { audit } from '@/lib/audit';

export async function saveWatermark(fd: FormData) {
  const u = await requireRole('admin');
  const enabled = fd.get('enabled') === '1';
  const text = String(fd.get('text') ?? '').trim().slice(0, 40) || 'SignalPost';
  await q(`insert into settings(key, value) values ('watermark_enabled', $1::jsonb), ('watermark_text', $2::jsonb)
           on conflict (key) do update set value = excluded.value, updated_at = now()`, [JSON.stringify(enabled), JSON.stringify(text)]);
  await audit(u.id, 'settings.watermark', undefined, { enabled, text });
  revalidatePath('/admin/watermark');
}
