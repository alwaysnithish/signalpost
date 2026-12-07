import { requireRole } from '@/lib/auth';
import { q } from '@/lib/db';
import MediaUpload from '@/components/MediaUpload';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Media library' };
export default async function Page() {
  await requireRole('writer', 'editor', 'publisher', 'admin');
  const rows = await q<{ id: string; alt: string | null; bytes: number; created_at: string; public_url: string | null; mime: string }>(
    'select id, alt, bytes, created_at, public_url, mime from media_assets order by created_at desc limit 40');
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-extrabold">Media library</h1>
      <p className="text-sm text-[var(--muted)]">Images and videos go straight from your browser to cloud storage (images are shrunk to WebP first). Copy an address into a story to use it.</p>
      <MediaUpload />
      <ul className="grid gap-3 sm:grid-cols-2">
        {rows.map((m) => (
          <li key={m.id} className="glass rounded-md p-3 text-sm">
            {m.mime.startsWith('video/')
              ? <div className="mb-2 grid h-40 w-full place-items-center rounded-md bg-[var(--sf)] text-[var(--mu)]">Video</div>
              : <img src={m.public_url ?? `/media/${m.id}`} alt={m.alt ?? ''} loading="lazy" className="mb-2 h-40 w-full rounded-md object-cover" />}
            <code className="break-all">{m.public_url ?? `/media/${m.id}`}</code>
            <span className="block text-[var(--muted)]">{Math.round(m.bytes / 1024)} KB · {new Date(m.created_at).toLocaleDateString('en-IN')}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
