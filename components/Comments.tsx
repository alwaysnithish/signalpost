'use client';
import { useCallback, useEffect, useState } from 'react';

type C = { id: string; parent_id: string | null; body: string; created_at: string; status: string; author: string; mine: boolean };
const post = (url: string, body: object) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const small = 'rounded-full px-3 py-1 text-sm text-[var(--muted)] hover:bg-[var(--soft)]';

export default function Comments({ articleId }: { articleId: string }) {
  const [list, setList] = useState<C[] | null>(null), [signedIn, setSignedIn] = useState(false);
  const [text, setText] = useState(''), [reply, setReply] = useState<string | null>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(() => fetch(`/api/comments?article_id=${articleId}`).then((r) => r.json()).then((j) => { setList(j.comments); setSignedIn(j.signedIn); }).catch(() => setMsg('Comments could not load.')), [articleId]);
  useEffect(() => { load(); }, [load]);

  async function submit() {
    if (!signedIn) { location.href = '/login'; return; }
    setBusy(true); setMsg('');
    const r = await post('/api/comments', { article_id: articleId, body: text, parent_id: reply });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg(j.error ?? 'Could not post.'); return; }
    setText(''); setReply(null);
    setMsg(j.status === 'held' ? 'Your comment is waiting for a moderator before it appears for others.' : '');
    load();
  }
  async function report(id: string) {
    if (!signedIn) { location.href = '/login'; return; }
    const r = await post('/api/comments/report', { comment_id: id, reason: 'Reported by reader' });
    setMsg(r.ok ? 'Thanks. A moderator will review it.' : 'Could not send the report.');
  }
  async function del(id: string) {
    if (!confirm('Delete your comment?')) return;
    await fetch(`/api/comments/${id}`, { method: 'DELETE' });
    load();
  }
  const top = (list ?? []).filter((c) => !c.parent_id);
  const item = (c: C, child = false) => (
    <div key={c.id} className={`py-3 ${child ? 'ml-6 border-l border-[var(--line)] pl-3' : 'border-b border-[var(--line)]'}`}>
      <p className="text-sm"><b>{c.author}</b> <span className="text-[var(--muted)]">· {new Date(c.created_at).toLocaleDateString('en-IN')}</span>{c.status === 'held' && <span className="chip ml-2">Awaiting review</span>}</p>
      <p className="whitespace-pre-wrap">{c.body}</p>
      {c.mine && <button className={small} onClick={() => del(c.id)}>Delete</button>}
      {!c.mine && c.status === 'visible' && <button className={small} onClick={() => report(c.id)}>Report</button>}
      {!child && c.status === 'visible' && <button className={small} onClick={() => { setReply(c.id); document.getElementById('cbox')?.focus(); }}>Reply</button>}
    </div>
  );
  return (
    <section id="comments" className="glass rounded-lg p-4" aria-labelledby="ch">
      <h2 id="ch" className="mb-1 text-lg font-bold">Comments{list ? ` (${list.length})` : ''}</h2>
      {list === null && !msg && <div className="skeleton h-16 rounded-md" />}
      {top.map((c) => <div key={c.id}>{item(c)}{(list ?? []).filter((r) => r.parent_id === c.id).map((r) => item(r, true))}</div>)}
      {list?.length === 0 && <p className="py-2 text-[var(--muted)]">No comments yet. Be the first.</p>}
      <label htmlFor="cbox" className="mt-3 block text-sm font-semibold">{reply ? 'Write a reply' : 'Add a comment'}{reply && <button className={small} onClick={() => setReply(null)}>Cancel reply</button>}</label>
      <textarea id="cbox" value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder={signedIn ? 'Share your thoughts. Be respectful.' : 'Sign in to join the conversation.'}
        className="mt-1 min-h-[80px] w-full rounded-md border border-[var(--line)] px-4 py-2" />
      <button onClick={submit} disabled={busy || (signedIn && !text.trim())} className="mt-2 rounded-md bg-brand px-5 py-2 font-semibold text-[var(--bg)] disabled:opacity-50">{signedIn ? (busy ? 'Posting…' : 'Post comment') : 'Sign in to comment'}</button>
      <p className="mt-2 text-sm text-[var(--muted)]">Comments appear right away and are reviewed afterwards. Suspicious ones are held automatically.</p>
      {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}
    </section>
  );
}
