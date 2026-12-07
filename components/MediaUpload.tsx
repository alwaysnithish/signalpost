'use client';
import { useState } from 'react';
import { uploadMedia } from '@/lib/clientUpload';

export default function MediaUpload() {
  const [url, setUrl] = useState(''), [err, setErr] = useState(''), [pct, setPct] = useState<number | null>(null);
  async function up(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget), file = fd.get('file') as File;
    if (!file?.size) { setErr('Choose a file first.'); return; }
    setErr(''); setUrl(''); setPct(0);
    const r = await uploadMedia(file, { alt: String(fd.get('alt') ?? ''), onProgress: setPct });
    setPct(null);
    if (r.ok) setUrl(r.url); else setErr(r.error);
  }
  return (
    <form onSubmit={up} className="glass space-y-3 rounded-lg p-5">
      <input name="file" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" aria-label="Image or video file" className="block w-full text-sm" />
      <input name="alt" maxLength={200} placeholder="Describe the image (alt text)" aria-label="Alt text" className="w-full rounded-md border border-[var(--line)] px-4 py-2" />
      <button disabled={pct !== null} className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)] disabled:opacity-50">{pct !== null ? `Uploading ${pct}%` : 'Upload'}</button>
      {pct !== null && <div role="progressbar" aria-valuenow={pct} className="h-2 overflow-hidden rounded bg-[var(--sf)]"><div className="h-full bg-brand transition-[width]" style={{ width: `${pct}%` }} /></div>}
      {err && <p role="alert" className="text-sm">{err}</p>}
      {url && <p role="status" className="text-sm">Uploaded. Address: <code className="break-all">{url}</code></p>}
    </form>
  );
}
