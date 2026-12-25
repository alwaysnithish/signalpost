'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export type Item = { id: string; mime: string; alt: string | null; filename: string | null; bytes: number; created_at: string; url: string; poster: string | null; used: number; mine: boolean };
const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

// What to paste, per file type: HTML for the file itself, an <iframe> that works on any website, or just the link.
function codes(m: Item, origin: string) {
  const alt = (m.alt ?? '').replace(/"/g, '&quot;');
  const isVideo = m.mime.startsWith('video/'), isImage = m.mime.startsWith('image/');
  const page = `${origin}/embed/${m.id}`;
  const out: [string, string][] = [];
  if (isImage) out.push(['HTML', `<img src="${m.url}" alt="${alt}" loading="lazy" style="max-width:100%;height:auto">`]);
  if (isVideo) out.push(['HTML', `<video controls playsinline preload="metadata"${m.poster ? ` poster="${m.poster}"` : ''} src="${m.url}" style="max-width:100%"></video>`]);
  if (!isImage && !isVideo) out.push(['HTML', `<a href="${m.url}" target="_blank" rel="noopener">${m.filename ?? 'Download file'}</a>`]);
  out.push(['iframe', `<iframe src="${page}" width="640" height="${isVideo ? 360 : isImage ? 420 : 120}" style="border:0;max-width:100%" allowfullscreen loading="lazy" title="${alt || 'RawSignal media'}"></iframe>`]);
  out.push(['Link', m.url]);
  return out;
}

export default function MediaLibrary({ items, origin }: { items: Item[]; origin: string }) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [tab, setTab] = useState(0);
  const [copied, setCopied] = useState('');
  const [msg, setMsg] = useState('');

  async function del(m: Item) {
    const warn = m.used > 0 ? `This file is used in ${m.used} place${m.used === 1 ? '' : 's'}. It will disappear from those posts.\n\nDelete it from the library and from storage anyway?` : 'Delete this file from the library and from storage? This cannot be undone.';
    if (!window.confirm(warn)) return;
    const r = await fetch(`/api/media/${m.id}${m.used > 0 ? '?force=1' : ''}`, { method: 'DELETE' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setMsg(j.error ?? 'Could not delete.'); return; }
    setMsg(j.bucketWarning ?? 'Deleted.');
    router.refresh();
  }
  const copy = (id: string, text: string) => { navigator.clipboard?.writeText(text); setCopied(id); setTimeout(() => setCopied(''), 1400); };

  return (
    <div className="space-y-3">
      {msg && <p role="status" className="rounded-lg bg-[var(--sf)] px-3 py-2 text-sm">{msg}</p>}
      <ul className="grid gap-3 sm:grid-cols-2">
        {items.map((m) => {
          const c = codes(m, origin), isOpen = open === m.id;
          return (
            <li key={m.id} className="fc !p-3 text-sm">
              <div className="relative overflow-hidden rounded-xl bg-[var(--sf)]">
                {m.mime.startsWith('video/')
                  ? <video src={m.url} poster={m.poster ?? undefined} controls preload="metadata" playsInline className="h-44 w-full bg-black object-contain" />
                  : m.mime.startsWith('image/') ? <img src={m.url} alt={m.alt ?? ''} loading="lazy" className="h-44 w-full object-cover" />
                  : <div className="grid h-44 place-items-center font-semibold text-[var(--mu)]">{m.filename ?? 'File'}</div>}
              </div>
              <p className="mt-2 truncate font-semibold">{m.filename ?? m.alt ?? m.id.slice(0, 8)}</p>
              <p className="text-[var(--mu)]">{kb(m.bytes)} · {new Date(m.created_at).toLocaleDateString('en-IN')} · {m.used ? `used in ${m.used}` : 'not used yet'}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button className="rounded-lg border border-[var(--ln)] px-3 py-1.5 font-semibold hover:bg-[var(--sf)]" onClick={() => copy(m.id, m.url)}>{copied === m.id ? 'Copied' : 'Copy link'}</button>
                <button className="rounded-lg border border-[var(--ln)] px-3 py-1.5 font-semibold hover:bg-[var(--sf)]" aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : m.id); setTab(0); }}>{'</>'} Embed code</button>
                {m.mine && <button className="ml-auto rounded-lg border border-[var(--er)] px-3 py-1.5 font-semibold text-[var(--er)] hover:bg-[var(--sf)]" onClick={() => del(m)}>Delete</button>}
              </div>
              {isOpen && (
                <div className="mt-2 rounded-xl border border-[var(--ln)] p-2">
                  <div role="tablist" className="mb-2 flex gap-1">
                    {c.map(([n], i) => <button key={n} role="tab" aria-selected={tab === i} onClick={() => setTab(i)} className={`rounded-md px-3 py-1 font-semibold ${tab === i ? 'bg-[var(--tx)] text-[var(--bg)]' : 'bg-[var(--sf)]'}`}>{n}</button>)}
                  </div>
                  <textarea readOnly rows={4} value={c[tab][1]} onFocus={(e) => e.currentTarget.select()} className="w-full resize-none rounded-lg border border-[var(--ln)] bg-[var(--cd)] p-2 font-mono text-xs" aria-label="Code to copy" />
                  <button className="mt-1 rounded-lg bg-brand px-3 py-1.5 font-semibold text-[var(--bg)]" onClick={() => copy(`${m.id}c`, c[tab][1])}>{copied === `${m.id}c` ? 'Copied' : 'Copy code'}</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {items.length === 0 && <p className="text-[var(--mu)]">No uploads yet.</p>}
    </div>
  );
}
