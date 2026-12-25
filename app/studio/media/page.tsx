import { headers } from 'next/headers';
import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';
import { publicUrlFor } from '@/lib/s3';
import { s3Base } from '@/lib/s3url';
import MediaUpload from '@/components/MediaUpload';
import MediaLibrary, { type Item } from '@/components/MediaLibrary';
import { originOf } from '@/lib/site';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Media library' };

export default async function Page() {
  const u = await requireRole('writer', 'editor', 'publisher', 'admin');
  const senior = u.roles.some((r) => ['editor', 'publisher', 'admin'].includes(r));
  type R = { id: string; mime: string; alt: string | null; filename: string | null; bytes: number; created_at: string; storage_key: string; public_url: string | null; uploaded_by: string | null; poster_key: string | null; used: number };
  const rows = await q<R>(`select m.id, m.mime, m.alt, m.filename, m.bytes, m.created_at, m.storage_key, m.public_url, m.uploaded_by,
      (select p.storage_key from media_assets p where p.id = m.poster_id) as poster_key,
      (( select count(*) from article_translations t where t.body_html like '%' || m.id::text || '%' or (m.public_url is not null and t.body_html like '%' || m.public_url || '%') )
       + ( select count(*) from articles a where a.cover_media_id = m.id or a.cover_media_id = m.poster_id )
       + ( select count(*) from live_updates l where l.media_id = m.id ))::int as used
    from media_assets m where m.poster_id is not null or not exists (select 1 from media_assets v where v.poster_id = m.id)
    order by m.created_at desc limit 60`).catch(() => []);
  const at = (k: string | null) => (k && s3Base() && /^uploads\//.test(k) ? publicUrlFor(k) : null);
  const items: Item[] = rows.map((m) => ({
    id: m.id, mime: m.mime, alt: m.alt, filename: m.filename, bytes: m.bytes, created_at: m.created_at,
    url: m.public_url ?? at(m.storage_key) ?? `/media/${m.id}`, poster: at(m.poster_key), used: m.used, mine: senior || m.uploaded_by === u.id,
  }));
  return (
    <div className="space-y-3">
      <h1 className="page-title !px-0">Media library</h1>
      <p className="text-sm text-[var(--mu)]">Pictures and videos go straight from your browser to cloud storage (pictures are shrunk to WebP first). Copy a link, or open <b>Embed code</b> for ready-made HTML or an iframe for any website. Deleting a file removes it from storage too.</p>
      <MediaUpload />
      <MediaLibrary items={items} origin={originOf(headers())} />
    </div>
  );
}
