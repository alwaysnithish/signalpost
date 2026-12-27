'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeSlug, validateSlug } from '@/lib/slug';
import { firstMedia, previewSrc } from '@/lib/cover';
import { uploadMedia } from '@/lib/clientUpload';
import ImageEditor from './ImageEditor';
import VideoTools from './VideoTools';
import VideoGuard from './VideoGuard';

type Lang = 'en' | 'te';
type Tr = { title: string; slug: string; summary: string; seo: string; seoTitle: string; og: string | null; body: string; tags: string };
export type EditorInit = { cover_id?: string | null;id: string; category_id: number; format: string; translations: { lang: Lang; slug: string; title: string; summary: string | null; body_html: string; seo_description: string | null; tags?: string[] }[] };
type Cat = { id: number; slug: string; name_en: string };
type Mode = 'write' | 'html' | 'preview';
import { parseEmbed, embedHtml, EMBED_PROVIDERS } from '@/lib/embeds';
type Dlg = { kind: 'image' | 'video' | 'embed' | 'file' | 'link' | 'poll' | 'table'; text?: string; url?: string };

const FORMATS: [string, string][] = [['article', 'Article'], ['short', 'Short post'], ['image', 'Photo story'], ['video', 'Video'], ['digest', 'Digest'], ['live', 'Live'], ['cricket', 'Cricket'], ['locality', 'Local'], ['poll', 'Poll']];
const H = { 'content-type': 'application/json' };
const MAP: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => MAP[c]);
const blank = (): Tr => ({ title: '', slug: '', summary: '', seo: '', seoTitle: '', og: null, body: '', tags: '' });
const figure = (align: string, inner: string, caption: string) => `<figure class="${align}">${inner}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;

function fromInit(i?: EditorInit) {
  const tr: Record<Lang, Tr> = { en: blank(), te: blank() };
  i?.translations.forEach((t) => { tr[t.lang] = { title: t.title, slug: t.slug, summary: t.summary ?? '', seo: t.seo_description ?? '', seoTitle: (t as any).seo_title ?? '', og: (t as any).og_media_id ?? null, body: t.body_html, tags: (t.tags ?? []).join(', ') }; });
return { id: i?.id ?? null as string | null, category: i ? String(i.category_id) : '', format: i?.format ?? 'article', cover: i?.cover_id ?? null as string | null, tr };
}
type S = ReturnType<typeof fromInit>;

const fmtBytes = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
function MediaDialog({ kind, onDone, onCancel }: { kind: Dlg['kind']; onDone: (html: string) => void; onCancel: () => void }) {
  const [file, setFile] = useState<File | null>(null), [poster, setPoster] = useState<File | null>(null);
  const [alt, setAlt] = useState(''), [cap, setCap] = useState(''), [align, setAlign] = useState(''), [url, setUrl] = useState(''), [name, setName] = useState('');
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [tool, setTool] = useState<'image' | 'video' | null>(null), [pct, setPct] = useState<number | null>(null), [secs, setSecs] = useState<number | undefined>();
  const raster = !!file && /^image\/(jpeg|png|webp)$/.test(file.type);
  function pick(f: File | null) {
    setFile(f); setPoster(null); setErr('');
    if (f && kind === 'file') setName(f.name.replace(/\.[^.]+$/, ''));
    if (f && kind === 'video') setTool('video'); // trim, compress and thumbnail first
  }
  async function go() {
    setErr('');
    if (kind === 'embed') {
      const e = parseEmbed(url);
      if (e) { onDone(embedHtml(e, cap, align)); return; }
      setErr('That address is not on the supported list. Paste the link, or the embed code the site gives you. For any other web page use the Link button, which can show a preview card.'); return;
    }
    if (!file) { setErr('Choose a file first.'); return; }
    if (kind === 'image' && !alt.trim()) { setErr('Add alt text that describes the image.'); return; }
    setBusy(true);
    if (kind === 'video') {
      let pid: string | undefined, purl = '';
      if (poster) { const p = await uploadMedia(poster, { alt: 'Video thumbnail' }); if (p.ok) { pid = p.id; purl = p.url; } }
      const r = await uploadMedia(file, { posterId: pid, duration: secs, onProgress: setPct });
      setBusy(false); setPct(null);
      if (!r.ok) { setErr(r.error); return; }
      onDone(figure(align, `<video controls playsinline preload="metadata" src="${r.url}"${purl ? ` poster="${purl.startsWith('/media/') ? `${purl}?w=800` : purl}"` : ''}></video>`, cap)); return;
    }
    const r = await uploadMedia(file, kind === 'image' ? { alt, onProgress: setPct } : { filename: file.name, onProgress: setPct });
    setBusy(false); setPct(null);
    if (!r.ok) { setErr(r.error); return; }
    if (kind === 'image') onDone(figure(align, `<img src="${r.url}" alt="${esc(alt)}" loading="lazy">`, cap));
    else onDone(`<figure class="doc"><a href="${r.url}">${esc(name.trim() || file.name)}</a><figcaption>${esc(file.name.split('.').pop()!.toUpperCase())} · ${fmtBytes(file.size)} · download</figcaption></figure>`);
  }
  const field = 'w-full rounded-md border border-[var(--line)] px-4 py-2';
  const accept = kind === 'image' ? 'image/jpeg,image/png,image/webp,image/gif,image/svg+xml,.svg' : kind === 'video' ? 'video/mp4,video/webm' : '.pdf,.doc,.docx,.xlsx,.pptx';
  const title = { image: 'Insert image', video: 'Insert video', embed: 'Embed from a link or embed code', file: 'Attach a document', link: '', poll: 'Add a poll', table: 'Insert a table' }[kind];
  return (
    <>
      <div role="dialog" aria-modal="true" aria-label={title} className="glass fixed inset-x-3 bottom-24 z-40 mx-auto max-w-lg space-y-3 rounded-lg p-5 shadow-2xl">
        <h2 className="gh !p-0">{title}</h2>
        {kind === 'embed'
          ? <div className="space-y-2">
              <textarea value={url} onChange={(e) => setUrl(e.target.value)} rows={3} placeholder={'Paste a link or embed code, e.g.\nhttps://vimeo.com/76979871\n<iframe src="https://…"></iframe>'} aria-label="Link or embed code" className={`${field} font-mono text-sm`} />
              <p role="status" className="text-sm text-[var(--mu)]">{url.trim() ? (parseEmbed(url) ? <>Detected: <b className="text-[var(--tx)]">{parseEmbed(url)!.provider}</b></> : 'Not recognised yet.') : `Works with ${EMBED_PROVIDERS}.`}</p>
            </div>
          : <input type="file" accept={accept} onChange={(e) => pick(e.target.files?.[0] ?? null)} aria-label="File" className="block w-full text-sm" />}
        {kind === 'image' && <input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={200} placeholder="Alt text (describe the image)" aria-label="Alt text" className={field} />}
        {kind === 'image' && raster && <button type="button" onClick={() => setTool('image')} className="rounded-md border border-[var(--line)] px-3 py-1.5 text-sm font-semibold hover:bg-[var(--sf)]">Edit image: crop, rotate, filters, resize</button>}
        {kind === 'video' && file && <button type="button" onClick={() => setTool('video')} className="rounded-md border border-[var(--line)] px-3 py-1.5 text-sm font-semibold hover:bg-[var(--sf)]">Edit video: trim, compress, thumbnail</button>}
        {kind === 'file' && <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="Link text, e.g. Read the full report" aria-label="Link text" className={field} />}
        {kind !== 'file' && <input value={cap} onChange={(e) => setCap(e.target.value)} maxLength={300} placeholder="Caption (optional)" aria-label="Caption" className={field} />}
        {kind !== 'file' && <select value={align} onChange={(e) => setAlign(e.target.value)} aria-label="Width" className={field}><option value="">Normal width</option><option value="wide">Wide</option><option value="full">Full width</option></select>}
        <p className="text-xs text-[var(--mu)]">
          {kind === 'image' && 'JPG, PNG, WebP, GIF or SVG (cleaned for safety). Optimized copies are made automatically. The first image in a post becomes its cover.'}
          {kind === 'video' && 'MP4 or WebM. Readers see it in a player without a download button. The thumbnail becomes the cover if the post has no image.'}
          {kind === 'file' && 'PDF, DOC, DOCX, XLSX or PPTX, up to 15 MB. Readers get a download link.'}
        </p>
        {err && <p role="alert" className="text-sm">{err}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={go} disabled={busy} className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)] disabled:opacity-50">{busy ? (pct !== null ? `Uploading ${pct}%` : 'Preparing…') : 'Insert'}</button>
          <button type="button" onClick={onCancel} className="rounded-md border border-[var(--line)] px-5 py-2">Cancel</button>
        </div>
        {busy && pct !== null && <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded bg-[var(--sf)]"><div className="h-full bg-brand transition-[width]" style={{ width: `${pct}%` }} /></div>}
      </div>
      {tool === 'image' && file && <ImageEditor file={file} onCancel={() => setTool(null)} onDone={(f) => { setFile(f); setTool(null); }} />}
      {tool === 'video' && file && <VideoTools file={file} onCancel={() => setTool(null)} onDone={(v, p, d) => { setFile(v); setPoster(p); setSecs(d); setTool(null); }} />}
    </>
  );
}

// Direct link insertion: any web address, with the text the reader sees, optionally as a preview card.
function TableDialog({ onDone, onCancel }: { onDone: (rows: number, cols: number, header: boolean) => void; onCancel: () => void }) {
  const [rows, setRows] = useState(4);
  const [cols, setCols] = useState(3);
  const [header, setHeader] = useState(true);
  const num = (v: string, max: number) => Math.min(max, Math.max(1, Math.floor(Number(v)) || 1));
  const field = 'w-24 rounded-md border border-[var(--line)] bg-transparent px-3 py-2 text-center';
  return (
    <div role="dialog" aria-modal="true" aria-label="Insert a table" className="fixed inset-0 z-50 grid place-items-end bg-black/50 p-0 sm:place-items-center sm:p-4" onMouseDown={(e) => e.stopPropagation()}>
      <div className="glass w-full max-w-sm space-y-4 rounded-t-2xl p-5 sm:rounded-2xl">
        <h2 className="text-lg font-bold">Insert a table</h2>
        <div className="flex gap-4">
          <label className="text-sm font-semibold">Rows<input type="number" min={1} max={30} value={rows} onChange={(e) => setRows(num(e.target.value, 30))} className={`${field} mt-1 block`} autoFocus /></label>
          <label className="text-sm font-semibold">Columns<input type="number" min={1} max={10} value={cols} onChange={(e) => setCols(num(e.target.value, 10))} className={`${field} mt-1 block`} /></label>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={header} onChange={(e) => setHeader(e.target.checked)} className="h-4 w-4" />First row is a heading</label>
        <div className="rounded-lg border border-[var(--line)] p-2" aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 3 }}>
          {Array.from({ length: Math.min(rows, 6) * cols }, (_, k) => <span key={k} style={{ height: 10, borderRadius: 3, background: header && k < cols ? 'var(--bl)' : 'var(--sf)' }} />)}
        </div>
        <p className="text-xs text-[var(--mu)]">You can add or remove rows and columns later from the Insert bar while the cursor is in the table. Tab moves to the next cell.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="rounded-md px-4 py-2 font-semibold hover:bg-[var(--sf)]" onClick={onCancel}>Cancel</button>
          <button type="button" className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)]" onClick={() => onDone(rows, cols, header)}>Insert table</button>
        </div>
      </div>
    </div>
  );
}

function PollDialog({ onDone, onCancel }: { onDone: (html: string) => void; onCancel: () => void }) {
  const [question, setQuestion] = useState('');
  const [opts, setOpts] = useState(['', '']);
  const [days, setDays] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (i: number, v: string) => setOpts((o) => o.map((x, j) => (j === i ? v : x)));
  async function go() {
    setBusy(true); setErr('');
    const r = await fetch('/api/polls/create', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question, options: opts, days }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErr(j.error ?? 'Could not create the poll.'); return; }
    onDone(`<figure class="poll" data-poll-id="${j.id}"><figcaption>${esc(j.question)}</figcaption></figure><p><br></p>`);
  }
  const field = 'w-full rounded-md border border-[var(--line)] bg-transparent px-3 py-2';
  return (
    <div role="dialog" aria-modal="true" aria-label="Add a poll" className="fixed inset-0 z-50 grid place-items-end bg-black/50 p-0 sm:place-items-center sm:p-4" onMouseDown={(e) => e.stopPropagation()}>
      <div className="glass max-h-[92dvh] w-full max-w-lg space-y-3 overflow-y-auto rounded-t-2xl p-5 sm:rounded-2xl">
        <h2 className="text-lg font-bold">Add a poll</h2>
        <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={200} placeholder="Ask your question" aria-label="Question" className={field} autoFocus />
        {opts.map((o, i) => (
          <div key={i} className="flex gap-2">
            <input value={o} onChange={(e) => set(i, e.target.value)} maxLength={100} placeholder={`Option ${i + 1}`} aria-label={`Option ${i + 1}`} className={field} />
            {opts.length > 2 && <button type="button" aria-label={`Remove option ${i + 1}`} className="rounded-md border border-[var(--line)] px-3" onClick={() => setOpts((x) => x.filter((_, j) => j !== i))}>✕</button>}
          </div>
        ))}
        {opts.length < 6 && <button type="button" className="text-sm font-semibold text-[var(--bl)]" onClick={() => setOpts((o) => [...o, ''])}>+ Add option</button>}
        <label className="block text-sm font-semibold">Voting closes
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className={`${field} mt-1`}>
            <option value={0}>Never</option><option value={1}>After 1 day</option><option value={3}>After 3 days</option><option value={7}>After 7 days</option><option value={30}>After 30 days</option>
          </select>
        </label>
        {err && <p role="alert" className="text-sm text-[var(--er)]">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="rounded-md px-4 py-2 font-semibold hover:bg-[var(--sf)]" onClick={onCancel}>Cancel</button>
          <button type="button" disabled={busy} className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)] disabled:opacity-60" onClick={go}>{busy ? 'Adding…' : 'Add poll'}</button>
        </div>
      </div>
    </div>
  );
}

function LinkDialog({ initialText, initialUrl, onDone, onCancel }: { initialText: string; initialUrl: string; onDone: (html: string) => void; onCancel: () => void }) {
  const [url, setUrl] = useState(initialUrl), [text, setText] = useState(initialText), [card, setCard] = useState(false), [tab, setTab] = useState(true);
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const field = 'w-full rounded-md border border-[var(--line)] px-4 py-2';
  async function go() {
    setErr('');
    const u = url.trim().replace(/^(?!https?:\/\/|mailto:)(www\.|[\w-]+\.[a-z]{2,}\b)/i, 'https://$1');
    if (!/^(https?:\/\/[^\s]+\.[^\s]+|mailto:[^\s@]+@[^\s@]+)$/i.test(u)) { setErr('Enter a full web address, like https://example.com/report.pdf'); return; }
    const shown = text.trim(), rel = 'noopener noreferrer nofollow', tgt = tab && !u.startsWith('mailto:') ? ' target="_blank"' : '';
    if (!card) { onDone(`<a href="${esc(u)}"${tgt} rel="${rel}">${esc(shown || u.replace(/^https?:\/\/(www\.)?/, ''))}</a>`); return; }
    setBusy(true);
    const r = await fetch(`/api/link-preview?url=${encodeURIComponent(u)}`).then((x) => x.json()).catch(() => ({}));
    setBusy(false);
    const pv = r.preview as { title: string; description: string; site: string } | null | undefined;
    const title = shown || pv?.title || u;
    onDone(`<figure class="linkcard"><a href="${esc(u)}" target="_blank" rel="${rel}"><strong>${esc(title)}</strong>${pv?.description ? `<br>${esc(pv.description)}` : ''}<br><em>${esc(pv?.site ?? new URL(u).hostname.replace(/^www\./, ''))}</em></a></figure>`);
  }
  return (
    <div role="dialog" aria-modal="true" aria-label="Insert link" className="glass fixed inset-x-3 bottom-24 z-40 mx-auto max-w-lg space-y-3 rounded-lg p-5 shadow-2xl">
      <h2 className="gh !p-0">Insert link</h2>
      <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/report.pdf" aria-label="Link address" autoFocus className={field} />
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="Link text, e.g. Read the full report" aria-label="Link text" className={field} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={tab} onChange={(e) => setTab(e.target.checked)} /> Open in a new tab</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={card} onChange={(e) => setCard(e.target.checked)} /> Show as a preview card (title and description fetched from the page)</label>
      {err && <p role="alert" className="text-sm">{err}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={go} disabled={busy} className="rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)] disabled:opacity-50">{busy ? 'Getting preview…' : 'Insert'}</button>
        <button type="button" onClick={onCancel} className="rounded-md border border-[var(--line)] px-5 py-2">Cancel</button>
      </div>
    </div>
  );
}

export default function Editor({ cats, initial }: { cats: Cat[]; initial?: EditorInit }) {
  const [s, setS] = useState<S>(() => fromInit(initial));
  const [lang, setLang] = useState<Lang>('en');
  const [mode, setMode] = useState<Mode>('write');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [status, setStatus] = useState(initial ? 'Saved' : 'Not saved yet');
  const [dirty, setDirty] = useState(false);
  const [dlg, setDlg] = useState<Dlg | null>(null);
  const [host, setHost] = useState('');
  useEffect(() => setHost(location.host), []);
  const [pickImg, setPickImg] = useState<{ file: File; target: 'cover' | 'og' } | null>(null);
  const [revs, setRevs] = useState<{ id: number; created_at: string; title: string | null }[] | null>(null);
  const [preview, setPreview] = useState('');
  const [tb, setTb] = useState<{ x: number; y: number } | null>(null);
  const [plus, setPlus] = useState<{ x: number; y: number } | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const savedRange = useRef<Range | null>(null);
  const [inTable, setInTable] = useState(false);
  // Undo/redo history for the story text, one stack per language. Typing is grouped (one step per pause), inserts and formatting are one step each.
  const hist = useRef<Record<Lang, { stack: string[]; i: number }>>({ en: { stack: [], i: -1 }, te: { stack: [], i: -1 } });
  const histTimer = useRef<ReturnType<typeof setTimeout>>();
  const [, setHv] = useState(0);
  const sRef = useRef(s);
  sRef.current = s;

  const cur = s.tr[lang];
  const autoM = firstMedia(cur.body) ?? firstMedia(s.tr.en.body) ?? firstMedia(s.tr.te.body);
  const autoSrc = autoM ? (autoM.kind === 'image' ? autoM.src : autoM.poster) : null;
  const coverSrc = s.cover ? `/media/${s.cover}?w=800` : autoSrc ? previewSrc(autoSrc) : null;
  const shareSrc = cur.og ? `/media/${cur.og}?og=1` : s.cover ? `/media/${s.cover}?og=1` : autoSrc ? previewSrc(autoSrc) : null;
  async function afterEdit(f: File) {
    const t = pickImg!.target; setPickImg(null); setStatus('Uploading image…');
    const r = await uploadMedia(f, { alt: '' });
    if (!r.ok) { setStatus(r.error); return; }
    if (t === 'cover') { setS((p) => ({ ...p, cover: r.id })); setDirty(true); } else update({ og: r.id });
    setStatus('Image ready. Save to keep it.');
  }
  const update = (patch: Partial<Tr>) => { setS((p) => ({ ...p, tr: { ...p.tr, [lang]: { ...p.tr[lang], ...patch } } })); setDirty(true); };
  const record = (html: string, l: Lang = lang) => {
    const h = hist.current[l];
    if (h.stack[h.i] === html) return;
    h.stack = h.stack.slice(0, h.i + 1); h.stack.push(html);
    if (h.stack.length > 200) h.stack.shift();
    h.i = h.stack.length - 1; setHv((v) => v + 1);
  };
  const flushHistory = () => { clearTimeout(histTimer.current); histTimer.current = undefined; if (body.current) record(body.current.innerHTML); };
  const onBodyInput = () => {
    if (!body.current) return;
    update({ body: body.current.innerHTML });
    const l = lang; clearTimeout(histTimer.current);
    histTimer.current = setTimeout(() => { histTimer.current = undefined; if (body.current) record(body.current.innerHTML, l); }, 450);
  };
  const commitBody = () => { onBodyInput(); flushHistory(); }; // for inserts and formatting: one undo step each
  const applyHtml = (html: string) => {
    const el = body.current; if (!el) return;
    el.innerHTML = html; update({ body: html });
    const r = document.createRange(); r.selectNodeContents(el); r.collapse(false);
    const sel = window.getSelection(); sel?.removeAllRanges(); sel?.addRange(r); el.focus();
  };
  const undo = () => { flushHistory(); const h = hist.current[lang]; if (h.i > 0) { h.i--; applyHtml(h.stack[h.i]); setHv((v) => v + 1); } };
  const redo = () => { flushHistory(); const h = hist.current[lang]; if (h.i < h.stack.length - 1) { h.i++; applyHtml(h.stack[h.i]); setHv((v) => v + 1); } };
  // ---- Tables: build, grow, shrink, header row, delete ----
  const makeTable = (rows: number, cols: number, header: boolean) => `<table>${header ? `<thead><tr>${'<th>Heading</th>'.repeat(cols)}</tr></thead>` : ''}<tbody>${`<tr>${'<td><br></td>'.repeat(cols)}</tr>`.repeat(Math.max(1, rows - (header ? 1 : 0)))}</tbody></table><p><br></p>`;
  const curCell = (): HTMLTableCellElement | null => {
    const n = window.getSelection()?.anchorNode;
    const c = (n && (n.nodeType === 1 ? (n as HTMLElement) : n.parentElement))?.closest('td,th') as HTMLTableCellElement | null;
    return c && body.current?.contains(c) ? c : null;
  };
  const cellLike = (src: Element, tag: 'td' | 'th') => { const c = document.createElement(tag); c.innerHTML = '<br>'; if (src.getAttribute('colspan')) c.removeAttribute('colspan'); return c; };
  const tableAct = (what: 'addRow' | 'addCol' | 'delRow' | 'delCol' | 'header' | 'delTable') => {
    const c = curCell(); if (!c) return;
    const t = c.closest('table') as HTMLTableElement, row = c.parentElement as HTMLTableRowElement, i = c.cellIndex;
    if (what === 'delTable') t.remove();
    else if (what === 'addRow') { const nr = document.createElement('tr'); for (let k = 0; k < row.cells.length; k++) nr.appendChild(cellLike(row.cells[k], 'td')); const inHead = row.parentElement?.tagName === 'THEAD'; (inHead ? (t.tBodies[0] ?? t.appendChild(document.createElement('tbody'))) : row.parentElement!).insertBefore(nr, inHead ? (t.tBodies[0]?.rows[0] ?? null) : row.nextSibling); }
    else if (what === 'addCol') Array.from(t.rows).forEach((r) => { const ref = r.cells[i]; const nc = cellLike(ref ?? r, ref?.tagName === 'TH' ? 'th' : 'td'); r.insertBefore(nc, ref ? ref.nextSibling : null); });
    else if (what === 'delRow') { if (t.rows.length <= 1) t.remove(); else row.remove(); }
    else if (what === 'delCol') { if (row.cells.length <= 1) t.remove(); else Array.from(t.rows).forEach((r) => r.cells[i]?.remove()); }
    else if (what === 'header') {
      const first = t.rows[0]; if (!first) return;
      const toTh = first.cells[0]?.tagName !== 'TH';
      Array.from(first.cells).forEach((cell) => { const n = document.createElement(toTh ? 'th' : 'td'); n.innerHTML = cell.innerHTML || '<br>'; cell.replaceWith(n); });
      if (toTh && first.parentElement?.tagName !== 'THEAD') { let th = t.tHead; if (!th) { th = document.createElement('thead'); t.insertBefore(th, t.firstChild); } th.appendChild(first); }
      if (!toTh && first.parentElement?.tagName === 'THEAD') { const tb = t.tBodies[0] ?? t.appendChild(document.createElement('tbody')); tb.insertBefore(first, tb.firstChild); t.tHead?.remove(); }
    }
    commitBody();
  };
  const onTableTab = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return false;
    const c = curCell(); if (!c) return false;
    e.preventDefault();
    const cells = Array.from((c.closest('table') as HTMLTableElement).querySelectorAll('td,th')) as HTMLElement[];
    let k = cells.indexOf(c) + (e.shiftKey ? -1 : 1);
    if (k >= cells.length) { tableAct('addRow'); const again = Array.from((c.closest('table') as HTMLTableElement).querySelectorAll('td,th')) as HTMLElement[]; k = cells.length < again.length ? cells.length : k; return pick(again[k]); }
    return pick(cells[k]);
  };
  function pick(cell?: HTMLElement) { if (!cell) return true; const r = document.createRange(); r.selectNodeContents(cell); r.collapse(true); const s2 = window.getSelection(); s2?.removeAllRanges(); s2?.addRange(r); return true; }

  const onKey = (e: React.KeyboardEvent) => {
    if (onTableTab(e)) return;
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); } else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo(); }
  };
  const canUndo = hist.current[lang].i > 0, canRedo = hist.current[lang].i < hist.current[lang].stack.length - 1;

  // Put the stored body into the editable area when the language or mode changes (not on every keystroke, so the caret stays put).
  useEffect(() => {
    if (mode === 'write' && body.current && body.current.innerHTML !== sRef.current.tr[lang].body) body.current.innerHTML = sRef.current.tr[lang].body;
    if (mode === 'write' && body.current) record(body.current.innerHTML); // first entry in this language's history
  }, [lang, mode]);
  // A change that did not come from typing (a restored version) shows up in the text area and can be undone.
  useEffect(() => {
    const el = body.current;
    if (mode === 'write' && el && document.activeElement !== el && el.innerHTML !== cur.body) { el.innerHTML = cur.body; record(cur.body); }
  }, [cur.body, mode]);

  // Floating format bar on text selection, and the "+" insert button on an empty line.
  useEffect(() => {
    const onSel = () => {
      const el = body.current, sel = window.getSelection();
      setTb(null); setPlus(null);
      if (!el || !sel || mode !== 'write' || sel.rangeCount === 0 || !wrap.current) return;
      const r = sel.getRangeAt(0);
      if (!el.contains(r.startContainer)) return;
      savedRange.current = r.cloneRange();
      setInTable(!!(r.startContainer.nodeType === 1 ? (r.startContainer as HTMLElement) : r.startContainer.parentElement)?.closest('td,th'));
      const wr = wrap.current.getBoundingClientRect();
      if (!sel.isCollapsed) {
        const rc = r.getBoundingClientRect();
        setTb({ x: rc.left - wr.left + rc.width / 2, y: rc.top - wr.top - 46 });
        return;
      }
      let blk: HTMLElement | null = r.startContainer.nodeType === 1 ? (r.startContainer as HTMLElement) : r.startContainer.parentElement;
      while (blk && blk !== el && blk.parentElement !== el) blk = blk.parentElement;
      const target = blk ?? el;
      if (!target.textContent?.trim()) {
        const br = target.getBoundingClientRect();
        setPlus({ x: br.left - wr.left - 42, y: br.top - wr.top + 4 });
      }
    };
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  }, [mode, lang]);

  const fmt = (cmd: string, v?: string) => { body.current?.focus(); document.execCommand(cmd, false, v); commitBody(); };
  const link = () => { setDlg({ kind: 'link', text: savedRange.current?.toString() ?? '' }); };
  const onPaste = (e: React.ClipboardEvent) => {
    const t = e.clipboardData.getData('text/plain').trim();
    if (!/^https?:\/\/[^\s]+$/.test(t)) return; // a pasted web address becomes a link (with the selected text, or after a short prompt)
    e.preventDefault();
    const sel = savedRange.current?.toString() ?? '';
    if (sel) insertHtml(`<a href="${esc(t)}" target="_blank" rel="noopener noreferrer nofollow">${esc(sel)}</a>`); else setDlg({ kind: 'link', url: t, text: '' });
  };
  // Every inserted picture, video, embed, poll or file has a small X in its top-right corner. Tapping it removes the block.
  const onBodyClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const f = (e.target as HTMLElement).closest('figure');
    if (!f || !body.current?.contains(f)) return;
    const r = f.getBoundingClientRect();
    if (e.clientX >= r.right - 46 && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.top + 46) {
      e.preventDefault();
      f.remove();
      commitBody();
    }
  };
  const insertHtml = (html: string) => {
    const el = body.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (savedRange.current && sel) { sel.removeAllRanges(); sel.addRange(savedRange.current); }
    else if (sel) { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); sel.removeAllRanges(); sel.addRange(r); }
    document.execCommand('insertHTML', false, html);
    commitBody(); setDlg(null); setPlus(null);
  };

  // Save: create a new story the first time, then update it. Autosave runs after a short pause.
  const save = useCallback(async () => {
    const cs = sRef.current;
    if (!cs.category) { setStatus('Choose a category to save'); return; }
    const trs = (['en', 'te'] as Lang[]).filter((l) => cs.tr[l].title.trim()).map((l) => ({
      lang: l, title: cs.tr[l].title, slug: cs.tr[l].slug || normalizeSlug(cs.tr[l].title),
      summary: cs.tr[l].summary, seo: cs.tr[l].seo, seo_title: cs.tr[l].seoTitle, og_id: cs.tr[l].og, body_html: cs.tr[l].body, tags: cs.tr[l].tags.split(',').map((x) => x.trim()).filter(Boolean),
    }));
    if (!trs.length) { setStatus('Add a title to save'); return; }
    setStatus('Saving…');
const payload = JSON.stringify({ category_id: Number(cs.category), format: cs.format, cover_id: cs.cover, translations: trs });
    const r = cs.id
      ? await fetch(`/api/articles/${cs.id}`, { method: 'PUT', headers: H, body: payload })
      : await fetch('/api/articles', { method: 'POST', headers: H, body: payload });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setStatus(j.error ?? 'Could not save. Your text is still here.'); return; }
    if (!cs.id && j.id) { setS((p) => ({ ...p, id: j.id })); window.history.replaceState(null, '', `/studio/${j.id}/edit`); }
    setDirty(false);
    setStatus(`Saved at ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`);
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => { save(); }, 2500);
    return () => clearTimeout(t);
  }, [s, dirty, save]);

  // Live preview uses the server's sanitizer, so it matches what readers see.
  useEffect(() => {
    if (mode !== 'preview') return;
    const t = setTimeout(async () => {
      const r = await fetch('/api/articles/sanitize', { method: 'POST', headers: H, body: JSON.stringify({ html: cur.body }) });
      const j = await r.json().catch(() => ({}));
      setPreview(j.html ?? '');
    }, 400);
    return () => clearTimeout(t);
  }, [mode, lang, cur.body]);

  async function loadRevisions() {
    if (!s.id) { setStatus('Save once before viewing history'); return; }
    const r = await fetch(`/api/articles/${s.id}/revisions`);
    const j = await r.json().catch(() => ({}));
    setRevs(j.revisions ?? []);
  }
  async function restore(rid: number) {
    if (!s.id) return;
    const r = await fetch(`/api/articles/${s.id}/revisions/${rid}`);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setStatus(j.error ?? 'Could not restore'); return; }
    const snap = j.snapshot as { category_id: number; format: string; translations: { lang: Lang; slug: string; title: string; summary: string | null; body_html: string; seo: string | null; tags?: string[] }[] };
    const tr: Record<Lang, Tr> = { en: blank(), te: blank() };
    snap.translations.forEach((t) => { tr[t.lang] = { title: t.title, slug: t.slug, summary: t.summary ?? '', seo: t.seo ?? '', seoTitle: sRef.current.tr[t.lang].seoTitle, og: sRef.current.tr[t.lang].og, body: t.body_html, tags: (t.tags ?? []).join(', ') }; });
    setS((p) => ({ ...p, category: String(snap.category_id), format: snap.format, tr }));
    setDirty(true);
    setRevs(null);
    setStatus('Earlier version restored. Saving…');
  }

  const slugMsg = cur.slug ? validateSlug(cur.slug, cats.map((c) => c.slug)) : null;
  const pill = (on: boolean) => `rounded-full px-3 py-1.5 text-sm font-semibold ${on ? 'bg-[var(--bl)] text-[var(--bg)]' : 'text-[var(--mu)] hover:bg-[var(--sf)]'}`;
  const tool = 'rounded-full px-2.5 py-1 text-sm font-bold hover:bg-[var(--sf)]';
  const field = 'w-full rounded-md border border-[var(--line)] px-4 py-2';

  return (
    <div className="space-y-3">
      <div className="glass sticky top-[70px] z-10 flex flex-wrap items-center gap-2 rounded-md p-2">
        <div className="flex gap-1" role="tablist" aria-label="Editing mode">
          <button role="tab" aria-selected={mode === 'write'} className={pill(mode === 'write')} onClick={() => setMode('write')}>Write</button>
          <button role="tab" aria-selected={mode === 'html'} className={pill(mode === 'html')} onClick={() => setMode('html')}>HTML</button>
          <button role="tab" aria-selected={mode === 'preview'} className={pill(mode === 'preview')} onClick={() => setMode('preview')}>Preview</button>
        </div>
        {mode === 'preview' && (
          <div className="flex gap-1"><button className={pill(device === 'desktop')} onClick={() => setDevice('desktop')}>Desktop</button><button className={pill(device === 'mobile')} onClick={() => setDevice('mobile')}>Mobile</button></div>
        )}
        <div className="flex gap-1" role="tablist" aria-label="Language">
          <button role="tab" aria-selected={lang === 'en'} className={pill(lang === 'en')} onClick={() => setLang('en')}>English</button>
          <button role="tab" aria-selected={lang === 'te'} lang="te" className={pill(lang === 'te')} onClick={() => setLang('te')}>తెలుగు</button>
        </div>
        {mode === 'write' && (
          <div className="flex gap-1" role="group" aria-label="History">
            <button type="button" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)" className={`${pill(false)} disabled:opacity-40`}>↶ Undo</button>
            <button type="button" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)" className={`${pill(false)} disabled:opacity-40`}>↷ Redo</button>
          </div>
        )}
        <span className="ml-auto text-xs text-[var(--mu)]" aria-live="polite">{status}</span>
        <button className={pill(false) + ' border border-[var(--line)]'} onClick={loadRevisions}>History</button>
        <button className="rounded-full bg-brand px-4 py-1.5 text-sm font-semibold text-[var(--bg)]" onClick={() => save()}>Save</button>
      </div>
      <div className="glass flex flex-wrap items-center gap-3 rounded-md p-3">
        <span className="text-sm font-semibold">Cover</span>
        {coverSrc ? <img src={coverSrc} alt="" className="h-16 w-24 rounded object-cover" /> : null}
        <span className="min-w-0 flex-1 text-sm text-[var(--mu)]">{s.cover ? 'Custom cover.' : coverSrc ? 'Automatic: the first image or video in the post.' : 'Add an image or video to the post and it becomes the cover. No separate upload needed.'}</span>
        <label className="cursor-pointer rounded-md border border-[var(--line)] px-3 py-1 text-sm font-semibold hover:bg-[var(--sf)]">
          Choose a different cover
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setPickImg({ file: f, target: 'cover' }); }} />
        </label>
        {s.cover && <button type="button" className="text-sm text-[var(--er)] underline" onClick={() => { setS((p) => ({ ...p, cover: null })); setDirty(true); }}>Use automatic</button>}
      </div>
      <div className="glass grid gap-2 rounded-md p-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Category
          <select value={s.category} onChange={(e) => { setS((p) => ({ ...p, category: e.target.value })); setDirty(true); }} className={field}>
            <option value="">Choose…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}
          </select></label>
        <label className="text-sm font-semibold">Format
          <select value={s.format} onChange={(e) => { setS((p) => ({ ...p, format: e.target.value })); setDirty(true); }} className={field}>
            {FORMATS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></label>
      </div>

      <article className="glass mx-auto rounded-lg p-5 md:p-8" style={{ maxWidth: mode === 'preview' && device === 'mobile' ? 420 : 760 }}>
        {mode !== 'preview' && (
          <>
            <input value={cur.title} onChange={(e) => update({ title: e.target.value, ...(cur.slug ? {} : {}) })} maxLength={200} lang={lang}
              placeholder={lang === 'te' ? 'శీర్షిక' : 'Title'} aria-label="Title"
              className="headline mb-2 w-full bg-transparent text-4xl font-extrabold outline-none md:text-5xl" />
            <textarea value={cur.summary} onChange={(e) => update({ summary: e.target.value })} maxLength={500} rows={2} lang={lang}
              placeholder={lang === 'te' ? 'ఉపశీర్షిక' : 'Subtitle or summary'} aria-label="Summary"
              className="mb-4 w-full resize-none bg-transparent text-xl text-[var(--t2)] outline-none" />
          </>
        )}

        {mode === 'write' && (
          <div ref={wrap} className="relative">
            {(!cur.body || cur.body === '<br>') && <p className="mb-2 text-sm text-[var(--mu)]">Start writing. Select text for formatting, or press + on an empty line to add an image, video, embed, table or divider.</p>}
            <div role="toolbar" aria-label="Insert" className="ed-insert" onMouseDown={(e) => e.preventDefault()}>
              {([['image', 'Image'], ['video', 'Video'], ['embed', 'Embed'], ['poll', 'Poll'], ['file', 'File']] as const).map(([k, l]) => (
                <button key={k} type="button" className="ed-ins" onClick={() => setDlg({ kind: k })}>{l}</button>
              ))}
              <button type="button" className="ed-ins" onClick={() => setDlg({ kind: 'link', text: '' })}>Link</button>
              <button type="button" className="ed-ins" onClick={() => setDlg({ kind: 'table' })}>Table</button>
              <button type="button" className="ed-ins" onClick={() => insertHtml('<hr>')}>Divider</button>
              {inTable && <>
                <span className="ed-sep" aria-hidden="true" />
                <button type="button" className="ed-ins ed-tbl" onClick={() => tableAct('addRow')}>+ Row</button>
                <button type="button" className="ed-ins ed-tbl" onClick={() => tableAct('addCol')}>+ Column</button>
                <button type="button" className="ed-ins ed-tbl" onClick={() => tableAct('delRow')}>− Row</button>
                <button type="button" className="ed-ins ed-tbl" onClick={() => tableAct('delCol')}>− Column</button>
                <button type="button" className="ed-ins ed-tbl" onClick={() => tableAct('header')}>Header row</button>
                <button type="button" className="ed-ins ed-tbl danger" onClick={() => tableAct('delTable')}>Delete table</button>
              </>}
              <button type="button" className="ed-ins" onClick={() => { body.current?.focus(); document.execCommand('insertUnorderedList'); commitBody(); }}>List</button>
            </div>
            <div ref={body} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={`Story text (${lang})`} lang={lang}
              onInput={onBodyInput} onBlur={onBodyInput} onPaste={onPaste} onKeyDown={onKey} onClick={onBodyClick}
              className="article ed-surface min-h-[360px] text-[1.05rem] leading-[1.75] outline-none" />
            {tb && (
              <div role="toolbar" aria-label="Formatting" className="glass absolute z-20 flex -translate-x-1/2 gap-0.5 rounded-full p-1 shadow-xl" style={{ left: tb.x, top: tb.y }}
                onMouseDown={(e) => e.preventDefault()}>
                <button className={tool} onClick={() => fmt('bold')} aria-label="Bold"><b>B</b></button>
                <button className={tool} onClick={() => fmt('italic')} aria-label="Italic"><i>i</i></button>
                <button className={tool} onClick={() => fmt('formatBlock', 'h2')} aria-label="Heading">H2</button>
                <button className={tool} onClick={() => fmt('formatBlock', 'h3')} aria-label="Subheading">H3</button>
                <button className={tool} onClick={() => fmt('formatBlock', 'blockquote')} aria-label="Quote">“</button>
                <button className={tool} onClick={link} aria-label="Link">Link</button>
              </div>
            )}
            {plus && (
              <div className="absolute z-10 flex items-center gap-1" style={{ left: plus.x, top: plus.y }} onMouseDown={(e) => e.preventDefault()}>
                <button type="button" aria-label="Insert" className="grid h-8 w-8 place-items-center rounded-full border border-[var(--line)] bg-[var(--gl)] text-lg text-[var(--bl)]" onClick={() => setPlus(p => p)}>+</button>
                <div className="glass flex gap-1 rounded-full p-1">
                  <button type="button" className={tool} onClick={() => setDlg({ kind: 'image' })}>Image</button>
                  <button type="button" className={tool} onClick={() => setDlg({ kind: 'video' })}>Video</button>
                  <button type="button" className={tool} onClick={() => setDlg({ kind: 'embed' })}>Embed</button>
                  <button type="button" className={tool} onClick={() => setDlg({ kind: 'poll' })}>Poll</button>
                  <button type="button" className={tool} onClick={() => setDlg({ kind: 'file' })}>File</button>
                  <button type="button" className={tool} onClick={() => setDlg({ kind: 'link', text: '' })}>Link</button>
                  <button type="button" className={tool} onClick={() => setDlg({ kind: 'table' })}>Table</button>
                  <button type="button" className={tool} onClick={() => insertHtml('<hr>')}>Divider</button>
                  <button type="button" className={tool} onClick={() => { body.current?.focus(); document.execCommand('insertUnorderedList'); commitBody(); }}>List</button>
                </div>
              </div>
            )}
          </div>
        )}

        {mode === 'html' && (
          <textarea value={cur.body} onChange={(e) => update({ body: e.target.value })} aria-label="HTML source" spellCheck={false}
            className="min-h-[420px] w-full rounded-md border border-[var(--line)] p-4 font-mono text-sm" />
        )}

        {mode === 'preview' && (
          <div className={device === 'mobile' ? 'mx-auto max-w-[390px] rounded-[28px] border-8 border-[var(--line)] p-4' : ''}>
            <h1 lang={lang} className="headline mb-2 text-3xl font-extrabold">{cur.title || (lang === 'te' ? 'శీర్షిక' : 'Untitled')}</h1>
            {cur.summary && <p className="mb-4 text-[var(--t2)]">{cur.summary}</p>}
            <div lang={lang} className="article" dangerouslySetInnerHTML={{ __html: preview }} /><VideoGuard key={preview} />
          </div>
        )}

        {mode !== 'preview' && (
          <div className="mt-8 grid gap-3 border-t border-[var(--line)] pt-5 md:grid-cols-2">
            <label className="text-sm font-semibold">Address (slug)
              <input value={cur.slug} onChange={(e) => update({ slug: e.target.value })} lang={lang} placeholder="created from the title" className={field + ' mt-1'} />
              <span className="mt-1 block text-xs font-normal" aria-live="polite">{slugMsg ?? (cur.slug || cur.title ? 'Looks good.' : 'Created from the title. Numbers only and reserved words are not allowed.')}</span>
            </label>
            <label className="text-sm font-semibold">Hashtags (comma separated, up to 8)
              <input value={cur.tags} onChange={(e) => update({ tags: e.target.value })} lang={lang} placeholder="budget, telangana, economy" className={field + ' mt-1'} />
            </label>
            <div className="md:col-span-2 space-y-3 rounded-md border border-[var(--line)] p-4">
              <h3 className="gh !p-0">Search and social sharing</h3>
              <p className="text-xs text-[var(--mu)]">Used by Google, WhatsApp, Facebook, Telegram and X. Leave blank to use the headline, summary and first image automatically.</p>
              <label className="block text-sm font-semibold">Sharing title ({cur.seoTitle.length}/120)
                <input value={cur.seoTitle} onChange={(e) => update({ seoTitle: e.target.value.slice(0, 120) })} lang={lang} placeholder={cur.title || 'Defaults to the headline'} className={field + ' mt-1'} /></label>
              <label className="block text-sm font-semibold">Sharing description ({cur.seo.length}/160 recommended)
                <textarea value={cur.seo} onChange={(e) => update({ seo: e.target.value.slice(0, 320) })} rows={2} lang={lang} placeholder={cur.summary || 'Defaults to the summary'} className={field + ' mt-1'} /></label>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold">Sharing image</span>
                <label className="cursor-pointer rounded-md border border-[var(--line)] px-3 py-1 font-semibold hover:bg-[var(--sf)]">Upload and crop
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setPickImg({ file: f, target: 'og' }); }} /></label>
                {cur.og && <button type="button" className="text-[var(--er)] underline" onClick={() => update({ og: null })}>Use automatic</button>}
                <span className="text-xs text-[var(--mu)]">{cur.og ? 'Custom image.' : shareSrc ? 'Automatic: cover or first image.' : 'None yet. The site card is used.'}</span>
              </div>
              <div aria-label="Preview of a shared link" className="max-w-sm overflow-hidden rounded-md border border-[var(--line)] bg-[var(--cd)]">
                {shareSrc ? <img src={shareSrc} alt="" className="aspect-[1.91/1] w-full object-cover" /> : <div className="aspect-[1.91/1] w-full bg-[var(--sf)]" />}
                <div className="p-3"><p className="text-xs uppercase text-[var(--mu)]">{host}</p><p className="line-clamp-2 font-semibold">{cur.seoTitle || cur.title || 'Headline'}</p><p className="line-clamp-2 text-sm text-[var(--t2)]">{cur.seo || cur.summary}</p></div>
              </div>
            </div>
          </div>
        )}
      </article>

      {pickImg && <ImageEditor file={pickImg.file} ratio={pickImg.target === 'og' ? 'Social 1.91:1' : '4:3'} onCancel={() => setPickImg(null)} onDone={afterEdit} />}
      {dlg && dlg.kind === 'link' && <LinkDialog initialText={dlg.text ?? ''} initialUrl={dlg.url ?? ''} onDone={insertHtml} onCancel={() => setDlg(null)} />}
      {dlg && dlg.kind === 'table' && <TableDialog onDone={(r, c, h) => insertHtml(makeTable(r, c, h))} onCancel={() => setDlg(null)} />}
      {dlg && dlg.kind === 'poll' && <PollDialog onDone={insertHtml} onCancel={() => setDlg(null)} />}
      {dlg && dlg.kind !== 'link' && dlg.kind !== 'poll' && dlg.kind !== 'table' && <MediaDialog kind={dlg.kind} onDone={insertHtml} onCancel={() => setDlg(null)} />}

      {revs && (
        <section className="glass mx-auto max-w-[760px] space-y-2 rounded-lg p-5" aria-label="History">
          <div className="flex items-center justify-between"><h2 className="gh !p-0">Earlier versions</h2><button className="text-sm text-[var(--bl)] underline" onClick={() => setRevs(null)}>Close</button></div>
          {revs.length === 0 && <p className="text-sm text-[var(--mu)]">No earlier versions yet. Versions are kept about once a minute while you edit.</p>}
          {revs.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-2 rounded-md border border-[var(--line)] p-3 text-sm">
              <span>{r.title || 'Untitled'} <span className="text-[var(--mu)]">· {new Date(r.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</span></span>
              <button className="rounded-full border border-[var(--line)] px-3 py-1 font-semibold hover:bg-[var(--sf)]" onClick={() => restore(r.id)}>Restore</button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
