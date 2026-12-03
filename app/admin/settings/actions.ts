'use server';
import { redirect } from 'next/navigation';
import { q } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { validateDigestSettings } from '@/lib/settings';

export async function saveSettings(fd: FormData) {
  const u = await requireRole('admin');
  const v = validateDigestSettings({ time: String(fd.get('time') ?? ''), tz: String(fd.get('tz') ?? ''), per: Number(fd.get('per')) });
  if (typeof v === 'string') redirect('/admin/settings?msg=' + encodeURIComponent(v));
  const set = (k: string, val: unknown) => q('insert into settings(key, value) values ($1, $2::jsonb) on conflict (key) do update set value = excluded.value, updated_at = now()', [k, JSON.stringify(val)]);
  await set('digest_time', v.time); await set('timezone', v.tz); await set('digest_per_category', v.per);
  await audit(u.id, 'settings.digest', undefined, v);
  redirect('/admin/settings?msg=' + encodeURIComponent('Settings saved.'));
}
