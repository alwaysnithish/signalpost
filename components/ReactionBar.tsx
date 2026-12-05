'use client';
import { useEffect, useState } from 'react';

const KINDS: [string, string, string][] = [
  ['like', 'Like', 'M7 22V11l5-9c2 0 3 1 3 3v4h5l-2 11zM3 11h4v11H3z'],
  ['insightful', 'Insightful', 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12c1 1 1 2 1 3h6c0-1 0-2 1-3a7 7 0 0 0-4-12z'],
  ['support', 'Support', 'M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11z'],
  ['sad', 'Sad', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 16c1-2 7-2 8 0M9 9h.01M15 9h.01'],
  ['angry', 'Angry', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 16c1-1 7-1 8 0M7 8l3 1.5M17 8l-3 1.5'],
];
type S = { counts: Record<string, number>; mine: string | null; saved: boolean; signedIn: boolean };
const Icon = ({ d }: { d: string }) => <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

export default function ReactionBar({ articleId }: { articleId: string }) {
  const [s, setS] = useState<S | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { fetch(`/api/react?article_id=${articleId}`).then((r) => r.json()).then(setS).catch(() => setErr('Reactions could not load.')); }, [articleId]);

  async function send(kind: string) {
    if (!s) return;
    if (!s.signedIn) { location.href = '/login'; return; }
    const prev = s;
    // Optimistic update; reverted if the server refuses.
    if (kind === 'save') setS({ ...s, saved: !s.saved });
    else {
      const c = { ...s.counts };
      if (s.mine) c[s.mine]--;
      if (s.mine !== kind) c[kind]++;
      setS({ ...s, counts: c, mine: s.mine === kind ? null : kind });
    }
    const r = await fetch('/api/react', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ article_id: articleId, kind }) });
    if (r.ok) setS(await r.json()); else { setS(prev); setErr((await r.json().catch(() => ({}))).error ?? 'Something went wrong.'); }
  }
  const btn = (on: boolean) => `inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm transition active:scale-95 hover:bg-[var(--soft)] ${on ? 'bg-[var(--soft)] font-bold text-brand' : 'text-[var(--muted)]'}`;
  return (
    <div className="glass rounded-3xl p-3" aria-busy={!s}>
      <div className="flex flex-wrap gap-1">
        {KINDS.map(([k, label, d]) => (
          <button key={k} onClick={() => send(k)} aria-pressed={s?.mine === k} className={btn(s?.mine === k)}><Icon d={d} />{label} {s?.counts[k] ?? ''}</button>
        ))}
        <button onClick={() => send('save')} aria-pressed={!!s?.saved} className={btn(!!s?.saved) + ' ml-auto'}><Icon d="M6 3h12v18l-6-4-6 4z" />{s?.saved ? 'Saved' : 'Save'}</button>
      </div>
      {err && <p role="alert" className="mt-2 text-sm">{err}</p>}
    </div>
  );
}
