'use client';
import { useState } from 'react';
import CopyButton from './CopyButton';

export default function AiPanel() {
  const [task, setTask] = useState('headline'), [text, setText] = useState(''), [out, setOut] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true); setErr(''); setOut('');
    const r = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ task, text }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) setOut(j.draft); else setErr(j.error ?? 'The assistant is unavailable.');
  }
  return (
    <section className="glass space-y-3 rounded-3xl p-5" aria-labelledby="ai">
      <h2 id="ai" className="gh">AI assistant (draft only)</h2>
      <p className="text-sm text-[var(--muted)]">Suggestions are drafts. Check every fact before you use one. The assistant never publishes anything.</p>
      <select value={task} onChange={(e) => setTask(e.target.value)} aria-label="Task" className="rounded-full border border-[var(--line)] px-4 py-2">
        <option value="headline">Headline options</option><option value="summary">Two-sentence summary</option><option value="translate_te">Translate to Telugu</option>
      </select>
      <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} placeholder="Paste the story text (up to 4000 characters)" aria-label="Story text" className="min-h-[100px] w-full rounded-2xl border border-[var(--line)] px-4 py-2" />
      <button onClick={run} disabled={busy || !text.trim()} className="rounded-full bg-brand px-5 py-2 font-semibold text-white disabled:opacity-50">{busy ? 'Working…' : 'Get draft'}</button>
      {err && <p role="alert" className="text-sm">{err}</p>}
      {out && <div className="space-y-2"><pre className="whitespace-pre-wrap rounded-2xl bg-[var(--soft)] p-3 text-sm">{out}</pre><CopyButton text={out} /></div>}
    </section>
  );
}
