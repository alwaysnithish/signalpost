'use client';
import { useState } from 'react';

export default function MediaUpload() {
  const [url, setUrl] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  async function up(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (!(fd.get('file') as File)?.size) { setErr('Choose an image first.'); return; }
    setBusy(true); setErr(''); setUrl('');
    const r = await fetch('/api/media', { method: 'POST', body: fd });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) setUrl(j.url); else setErr(j.error ?? 'Upload failed.');
  }
  return (
    <form onSubmit={up} className="glass space-y-3 rounded-lg p-5">
      <input name="file" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Image file" className="block w-full text-sm" />
      <input name="alt" maxLength={200} placeholder="Describe the image (alt text)" aria-label="Alt text" className="w-full rounded-md border border-[var(--line)] px-4 py-2" />
      <button disabled={busy} className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)] disabled:opacity-50">{busy ? 'Uploading…' : 'Upload'}</button>
      {err && <p role="alert" className="text-sm">{err}</p>}
      {url && <p role="status" className="text-sm">Uploaded. Address: <code className="break-all">{url}</code></p>}
    </form>
  );
}
