'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeSlug, validateSlug } from '@/lib/slug';

type Lang = 'en' | 'te';
type Tr = { title: string; slug: string; summary: string; seo: string; body: string; tags: string };
export type EditorInit = { cover_id?: string | null;id: string; category_id: number; format: string; translations: { lang: Lang; slug: string; title: string; summary: string | null; body_html: string; seo_description: string | null; tags?: string[] }[] };
type Cat = { id: number; slug: string; name_en: string };
type Mode = 'write' | 'html' | 'preview';
type Dlg = { kind: 'image' | 'video' | 'embed' };

const FORMATS: [string, string][] = [['article', 'Article'], ['short', 'Short post'], ['image', 'Photo story'], ['video', 'Video'], ['digest', 'Digest'], ['live', 'Live'], ['cricket', 'Cricket'], ['locality', 'Local'], ['poll', 'Poll']];
const H = { 'content-type': 'application/json' };
const MAP: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => MAP[c]);
const blank = (): Tr => ({ title: '', slug: '', summary: '', seo: '', body: '', tags: '' });
const youtubeId = (u: string) => u.match(/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/watch\?(?:[^#]*&)?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/)?.[1] ?? null;
const figure = (align: string, inner: string, caption: string) => `<figure class="${align}">${inner}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;

function fromInit(i?: EditorInit) {
  const tr: Record<Lang, Tr> = { en: blank(), te: blank() };
  i?.translations.forEach((t) => { tr[t.lang] = { title: t.title, slug: t.slug, summary: t.summary ?? '', seo: t.seo_description ?? '', body: t.body_html, tags: (t.tags ?? []).join(', ') }; });
return { id: i?.id ?? null as string | null, category: i ? String(i.category_id) : '', format: i?.format ?? 'article', cover: i?.cover_id ?? null as string | null, tr };
}
type S = ReturnType<typeof fromInit>;

function MediaDialog({ kind, onDone, onCancel }: { kind: Dlg['kind']; onDone: (html: string) => void; onCancel: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState(''), [cap, setCap] = useState(''), [align, setAlign] = useState(''), [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  async function go() {
    setErr('');
    if (kind === 'embed') {
      const u = url.trim(), id = youtubeId(u);
      if (id) { onDone(figure(align, `<iframe src="https://www.youtube-nocookie.com/embed/${id}" title="${esc(cap || 'Video')}" loading="lazy" allowfullscreen></iframe>`, cap)); return; }
      if (/^https:\/\//.test(u)) { onDone(`<figure class="linkcard"><a href="${esc(u)}" target="_blank" rel="noopener noreferrer nofollow">${esc(u)}</a></figure>`); return; }
      setErr('Paste a full https:// link. YouTube videos play inside the story; other links appear as a link card.');
      return;
    }
    if (!file) { setErr('Choose a file first.'); return; }
    if (kind === 'image' && !alt.trim()) { setErr('Add alt text that describes the image.'); return; }
    setBusy(true);
    const fd = new FormData();
    fd.append('file', file); fd.append('alt', alt);
    const r = await fetch('/api/media', { method: 'POST', body: fd });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErr(j.error ?? 'Upload failed.'); return; }
    onDone(kind === 'image'
      ? figure(align, `<img src="${j.url}" alt="${esc(alt)}" loading="lazy">`, cap)
      : figure(align, `<video controls playsinline preload="metadata" src="${j.url}"></video>`, cap));
  }
  const field = 'w-full rounded-md border border-[var(--line)] px-4 py-2';
  return (
    <div role="dialog" aria-modal="true" aria-label={kind} className="glass fixed inset-x-3 bottom-24 z-40 mx-auto max-w-lg space-y-3 rounded-lg p-5 shadow-2xl">
      <h2 className="gh !p-0">{kind === 'image' ? 'Insert image' : kind === 'video' ? 'Insert video' : 'Insert embed'}</h2>
      {kind === 'embed'
        ? <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" aria-label="Link" className={field} />
        : <input type="file" accept={kind === 'image' ? 'image/jpeg,image/png,image/webp' : 'video/mp4,video/webm'} onChange={(e) => setFile(e.target.files?.[0] ?? null)} aria-label="File" className="block w-full text-sm" />}
      {kind === 'image' && <input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={200} placeholder="Alt text (describe the image)" aria-label="Alt text" className={field} />}
      <input value={cap} onChange={(e) => setCap(e.target.value)} maxLength={300} placeholder="Caption (optional)" aria-label="Caption" className={field} />
      <select value={align} onChange={(e) => setAlign(e.target.value)} aria-label="Width" className={field}>
        <option value="">Normal width</option><option value="wide">Wide</option><option value="full">Full width</option>
      </select>
      {kind === 'video' && <p className="text-xs text-[var(--mu)]">MP4 or WebM, up to the site limit. Videos are stored as uploaded.</p>}
      {err && <p role="alert" className="text-sm">{err}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={go} disabled={busy} className="rounded-full bg-brand px-5 py-2 font-semibold text-[var(--bg)] disabled:opacity-50">{busy ? 'Uploading…' : 'Insert'}</button>
        <button type="button" onClick={onCancel} className="rounded-full border border-[var(--line)] px-5 py-2">Cancel</button>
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
  const [revs, setRevs] = useState<{ id: number; created_at: string; title: string | null }[] | null>(null);
  const [preview, setPreview] = useState('');
  const [tb, setTb] = useState<{ x: number; y: number } | null>(null);
  const [plus, setPlus] = useState<{ x: number; y: number } | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const savedRange = useRef<Range | null>(null);
  const sRef = useRef(s);
  sRef.current = s;

  const cur = s.tr[lang];
  const update = (patch: Partial<Tr>) => { setS((p) => ({ ...p, tr: { ...p.tr, [lang]: { ...p.tr[lang], ...patch } } })); setDirty(true); };
  const onBodyInput = () => { if (body.current) update({ body: body.current.innerHTML }); };

  // Put the stored body into the editable area when the language or mode changes (not on every keystroke, so the caret stays put).
  useEffect(() => {
    if (mode === 'write' && body.current && body.current.innerHTML !== sRef.current.tr[lang].body) body.current.innerHTML = sRef.current.tr[lang].body;
  }, [lang, mode]);

  // Floating format bar on text selection, and the "+" insert button on an empty line.
  useEffect(() => {
    const onSel = () => {
      const el = body.current, sel = window.getSelection();
      setTb(null); setPlus(null);
      if (!el || !sel || mode !== 'write' || sel.rangeCount === 0 || !wrap.current) return;
      const r = sel.getRangeAt(0);
      if (!el.contains(r.startContainer)) return;
      savedRange.current = r.cloneRange();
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

  const fmt = (cmd: string, v?: string) => { body.current?.focus(); document.execCommand(cmd, false, v); onBodyInput(); };
  const link = () => { const u = prompt('Link address (https://…)'); if (u && /^https?:\/\//.test(u)) fmt('createLink', u); };
  const insertHtml = (html: string) => {
    const el = body.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (savedRange.current && sel) { sel.removeAllRanges(); sel.addRange(savedRange.current); }
    document.execCommand('insertHTML', false, html);
    onBodyInput(); setDlg(null); setPlus(null);
  };

  // Save: create a new story the first time, then update it. Autosave runs after a short pause.
  const save = useCallback(async () => {
    const cs = sRef.current;
    if (!cs.category) { setStatus('Choose a category to save'); return; }
    const trs = (['en', 'te'] as Lang[]).filter((l) => cs.tr[l].title.trim()).map((l) => ({
      lang: l, title: cs.tr[l].title, slug: cs.tr[l].slug || normalizeSlug(cs.tr[l].title),
      summary: cs.tr[l].summary, seo: cs.tr[l].seo, body_html: cs.tr[l].body, tags: cs.tr[l].tags.split(',').map((x) => x.trim()).filter(Boolean),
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
    snap.translations.forEach((t) => { tr[t.lang] = { title: t.title, slug: t.slug, summary: t.summary ?? '', seo: t.seo ?? '', body: t.body_html, tags: (t.tags ?? []).join(', ') }; });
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
        <span className="ml-auto text-xs text-[var(--mu)]" aria-live="polite">{status}</span>
        <button className={pill(false) + ' border border-[var(--line)]'} onClick={loadRevisions}>History</button>
        <button className="rounded-full bg-brand px-4 py-1.5 text-sm font-semibold text-[var(--bg)]" onClick={() => save()}>Save</button>
      </div>
      <div className="glass flex flex-wrap items-center gap-3 rounded-md p-3">
        <span className="text-sm font-semibold">Cover image</span>
        {s.cover
          ? <img src={`/media/${s.cover}?w=800`} alt="" className="h-16 w-24 rounded-xl object-cover" />
          : <span className="text-sm text-[var(--mu)]">None. Stories without a cover show no picture.</span>}
        <label className="cursor-pointer rounded-full border border-[var(--line)] px-3 py-1 text-sm font-semibold hover:bg-[var(--sf)]">
          Upload
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const fd = new FormData();
              fd.append('file', f);
              const r = await fetch('/api/media', { method: 'POST', body: fd });
              const j = await r.json().catch(() => ({}));
              if (r.ok) { setS((p) => ({ ...p, cover: j.id })); setDirty(true); } else setStatus(j.error ?? 'Upload failed.');
            }} />
        </label>
        {s.cover && <button type="button" className="text-sm text-[var(--er)] underline" onClick={() => { setS((p) => ({ ...p, cover: null })); setDirty(true); }}>Remove</button>}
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
            <div ref={body} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={`Story text (${lang})`} lang={lang}
              onInput={onBodyInput} onBlur={onBodyInput}
              className="article min-h-[360px] text-[1.2rem] leading-[1.8] outline-none" />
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
                  <button type="button" className={tool} onClick={() => insertHtml('<table><tbody><tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr><tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr></tbody></table>')}>Table</button>
                  <button type="button" className={tool} onClick={() => insertHtml('<hr>')}>Divider</button>
                  <button type="button" className={tool} onClick={() => { body.current?.focus(); document.execCommand('insertUnorderedList'); onBodyInput(); }}>List</button>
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
            <div lang={lang} className="article" dangerouslySetInnerHTML={{ __html: preview }} />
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
            <label className="text-sm font-semibold">Search description ({cur.seo.length}/160)
              <textarea value={cur.seo} onChange={(e) => update({ seo: e.target.value.slice(0, 320) })} rows={2} lang={lang} className={field + ' mt-1'} />
            </label>
          </div>
        )}
      </article>

      {dlg && <MediaDialog kind={dlg.kind} onDone={insertHtml} onCancel={() => setDlg(null)} />}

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
