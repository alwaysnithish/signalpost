'use server';
import { q } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { cleanIntegrations, FIELDS } from '@/lib/integrationFields';

export type SaveResult = { ok: boolean; message: string };

export async function saveIntegrations(_prev: SaveResult | null, fd: FormData): Promise<SaveResult> {
  const u = await requireRole('admin');
  const input = Object.fromEntries(FIELDS.map((f) => [f.key, String(fd.get(f.key) ?? '')]));
  const r = cleanIntegrations(input, fd.get('consent') === '1');
  if ('error' in r) return { ok: false, message: r.error };
  await q(`insert into settings(key, value) values ('integrations', $1::jsonb) on conflict (key) do update set value = excluded.value, updated_at = now()`, [JSON.stringify(r.value)]);
  await audit(u.id, 'settings.integrations', undefined, { connected: Object.keys(r.value).filter((k) => k !== 'consent') });
  // The page cache is refreshed by the form right after this returns (see IntegrationsForm), which keeps this confirmation on screen.
  return { ok: true, message: 'Saved. The connections are live on the site now.' };
}
